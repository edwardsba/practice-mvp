/**
 * Guard (MS-2): a submit that stops and says nothing fails.
 * Follows the handler given to `onSubmit`, whether written inline, named in
 * the file, wrapped in `useCallback`, imported, or called from the inline handler.
 * Fails by default. No exceptions. Plants stay in memory.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectImports,
  parseSource,
  ts,
  walkRepoFiles,
  type ParsedSource,
} from "@/lib/ui/guard-tools"

type FunctionLike = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression | ts.MethodDeclaration

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function isFunctionLike(node: ts.Node): node is FunctionLike {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isArrowFunction(node) ||
    ts.isFunctionExpression(node) ||
    ts.isMethodDeclaration(node)
  )
}

function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null
  const base = specifier.startsWith("@/")
    ? specifier.slice(2)
    : join(from, "..", specifier).replaceAll("\\", "/")
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const candidate = `${base}${ext}`.replace(/^\.\//, "")
    try {
      readFileSync(join(REPO_ROOT, candidate))
      return candidate
    } catch {
      continue
    }
  }
  return null
}

/** A call that puts words on screen, or the browser's own required-field message. */
const SAYS_WHY = /^(set\w*(Error|Message)|setError|reportValidity|setCustomValidity|showError|toast)$/

function callName(call: ts.CallExpression): string {
  const callee = call.expression
  if (ts.isIdentifier(callee)) return callee.text
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text
  return ""
}

function saysWhy(node: ts.Node): boolean {
  let found = false
  const visit = (child: ts.Node) => {
    if (found) return
    if (ts.isCallExpression(child) && SAYS_WHY.test(callName(child))) {
      found = true
      return
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return found
}

/** Waiting on a save already running is not a refusal. */
const ALREADY_BUSY = /\b(busy|pending|saving|loading|submitting|inFlight)\b/i

function refusingReturns(fn: FunctionLike): ts.ReturnStatement[] {
  const out: ts.ReturnStatement[] = []
  const visit = (node: ts.Node) => {
    if (node !== fn && isFunctionLike(node)) return
    if (ts.isReturnStatement(node)) {
      const value = node.expression
      if (!value || value.kind === ts.SyntaxKind.FalseKeyword) out.push(node)
    }
    ts.forEachChild(node, visit)
  }
  if (fn.body) visit(fn.body)
  return out
}

function enclosingIf(node: ts.Node, fn: FunctionLike): ts.IfStatement | null {
  let walk: ts.Node | undefined = node.parent
  while (walk && walk !== fn) {
    if (ts.isIfStatement(walk)) return walk
    walk = walk.parent
  }
  return null
}

/** Calls that neither say why nor go on to save. */
const NOT_WORK = /^(preventDefault|stopPropagation|log|warn|error|info|debug)$/

function doesWork(node: ts.Node): boolean {
  let found = false
  const visit = (child: ts.Node) => {
    if (found || (child !== node && isFunctionLike(child))) return
    if (ts.isCallExpression(child) && !NOT_WORK.test(callName(child))) {
      found = true
      return
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return found
}

function stopsSilently(fn: FunctionLike): boolean {
  for (const ret of refusingReturns(fn)) {
    const guard = enclosingIf(ret, fn)
    if (!guard) continue
    if (ALREADY_BUSY.test(guard.expression.getText())) continue
    const before =
      ret.parent && ts.isBlock(ret.parent)
        ? ret.parent.statements.slice(0, ret.parent.statements.indexOf(ret))
        : []
    if (before.some((statement) => saysWhy(statement))) continue
    if (before.some((statement) => doesWork(statement))) continue
    return true
  }
  return false
}

function namedFunctions(parsed: ParsedSource): Map<string, FunctionLike> {
  const out = new Map<string, FunctionLike>()
  const unwrap = (expr: ts.Expression): FunctionLike | null => {
    if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) return expr
    if (ts.isCallExpression(expr) && expr.arguments[0]) return unwrap(expr.arguments[0])
    if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) return unwrap(expr.expression)
    return null
  }
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name) out.set(node.name.text, node)
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const fn = unwrap(node.initializer)
      if (fn) out.set(node.name.text, fn)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return out
}

function importedFunction(rel: string, parsed: ParsedSource, local: string): FunctionLike | null {
  const binding = collectImports(parsed).find((item) => item.local === local)
  if (!binding) return null
  const target = resolveImport(rel, binding.specifier)
  if (!target) return null
  const other = parseSource(target, readFileSync(join(REPO_ROOT, target), "utf8"))
  return namedFunctions(other).get(binding.imported) ?? null
}

/** Every function a submit runs: the handler, and the functions it calls by name. */
function handlersFor(
  rel: string,
  parsed: ParsedSource,
  expr: ts.Expression,
  named: Map<string, FunctionLike>,
): FunctionLike[] {
  const out: FunctionLike[] = []
  const seen = new Set<ts.Node>()
  const add = (fn: FunctionLike | null | undefined) => {
    if (!fn || seen.has(fn)) return
    seen.add(fn)
    out.push(fn)
    const visit = (node: ts.Node) => {
      if (node !== fn && isFunctionLike(node)) return
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        add(named.get(node.expression.text))
      }
      ts.forEachChild(node, visit)
    }
    if (fn.body) visit(fn.body)
  }
  const resolve = (value: ts.Expression) => {
    if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) add(value)
    else if (ts.isIdentifier(value)) add(named.get(value.text) ?? importedFunction(rel, parsed, value.text))
    else if (ts.isParenthesizedExpression(value) || ts.isAsExpression(value)) resolve(value.expression)
    else if (ts.isConditionalExpression(value)) {
      resolve(value.whenTrue)
      resolve(value.whenFalse)
    }
  }
  resolve(expr)
  return out
}

export function checkSilentRefuseSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel) || rel === "components/shared/save-form.tsx") return []
  const parsed = parseSource(rel, source)
  const named = namedFunctions(parsed)
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "onSubmit") {
      const init = node.initializer
      if (init && ts.isJsxExpression(init) && init.expression) {
        for (const fn of handlersFor(rel, parsed, init.expression, named)) {
          if (stopsSilently(fn)) hits.push(`${rel}: submit stops without a message`)
        }
      }
    }
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      /submit/i.test(node.name.text) &&
      /preventDefault\s*\(/.test(node.body?.getText() ?? "") &&
      stopsSilently(node)
    ) {
      hits.push(`${rel}: submit stops without a message`)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return [...new Set(hits)]
}

const PLANTS = [
  {
    name: "names return",
    source: `export function P() { return <form onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return }} /> }`,
  },
  {
    name: "spaces return false",
    source: `export function P() { return <SaveForm onSubmit={() => { if (!firstName.trim()) return false }} /> }`,
  },
  {
    name: "canSave return",
    source: `export function P() { return <form onSubmit={(event) => { event.preventDefault(); if (!canSave) return; void save() }} /> }`,
  },
  {
    name: "handleSubmit silent",
    source: `export function P() { function handleSubmit(event: { preventDefault(): void }) { event.preventDefault(); if (!ok) return } return null }`,
  },
  {
    name: "named function passed to onSubmit returns false",
    source: `export function P() { function go() { if (!name.trim()) { return false } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "arrow constant passed to onSubmit",
    source: `export function P() { const go = () => { if (!name.trim()) return false }; return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "useCallback handler",
    source: `export function P() { const go = useCallback(() => { if (!name.trim()) { return false } }, [name]); return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "async named handler",
    source: `export function P() { async function check() { const ok = await valid(); if (!ok) return false } return <SaveForm onSubmit={check} /> }`,
  },
  {
    name: "inline handler calls a named check",
    source: `export function P() { function check() { if (!name.trim()) return false; return true } return <SaveForm onSubmit={() => check()} /> }`,
  },
  {
    name: "message set only in another branch",
    source: `export function P() { function go() { if (!first.trim()) { setError("Add a first name"); return false } if (!last.trim()) { return false } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "message set after the return",
    source: `export function P() { function go() { if (!name.trim()) { return false; setError("never shown") } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "a log is not a message",
    source: `export function P() { function go() { if (!name.trim()) { console.warn("no name"); return false } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "handler chosen by a condition",
    source: `export function P() { function quiet() { if (!ok) return false } return <SaveForm onSubmit={editing ? quiet : undefined} /> }`,
  },
  {
    name: "plain form named handler with preventDefault",
    source: `export function P() { const onSave = (event: { preventDefault(): void }) => { event.preventDefault(); if (!draft) { return } }; return <form onSubmit={onSave} /> }`,
  },
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkSilentRefuseSource("components/broken.tsx", plant.source)
  if (!hits.some((hit) => hit.includes("without a message"))) missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)

const allowed = [
  {
    name: "a refused save that says why",
    source: `export function P() { return <SaveForm onSubmit={() => { if (!name.trim()) { setRefuseError(namesRequired()); return false } }} /> }`,
  },
  {
    name: "a named handler that says why",
    source: `export function P() { function go() { if (!name.trim()) { setRefuseError(namesRequired()); return false } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "the browser's own required-field message",
    source: `export function P() { function go(event: { currentTarget: HTMLFormElement }) { if (!event.currentTarget.checkValidity()) { event.currentTarget.reportValidity(); return false } } return <SaveForm onSubmit={go} /> }`,
  },
  {
    name: "a second press while saving",
    source: `export function P() { return <form onSubmit={(event) => { event.preventDefault(); if (saving) return; void save() }} /> }`,
  },
  {
    name: "a branch that saves and then returns",
    source: `export function P() { async function check() { const lines = await find(); if (lines.length === 0) { submit(); return } open(lines) } return <SaveForm onSubmit={() => { void check() }} /> }`,
  },
  {
    name: "a handler that only stops the event leaving a layer",
    source: `export function P() { return <form onSubmit={(event) => event.stopPropagation()} /> }`,
  },
]
for (const item of allowed) {
  assert.deepEqual(checkSilentRefuseSource("components/broken.tsx", item.source), [], item.name)
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkSilentRefuseSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log(`silent-refuse-guard.selftest.ts: ok (${PLANTS.length} plants caught)`)
