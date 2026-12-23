/**
 * Guard (DT-4, PV-2): a caught error may only be given to messageForUser or
 * logError, checked with instanceof, or thrown again. Reads code with the
 * shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const ALLOWED_CALLEES = new Set(["messageForUser", "logError", "unstable_rethrow"])

function unwrap(expr: ts.Expression): ts.Expression {
  let current = expr
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression
  }
  return current
}

function callName(expr: ts.Expression): string | null {
  const inner = unwrap(expr)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) return inner.name.text
  return null
}

function bindingShadows(node: ts.Node, name: string): boolean {
  if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
    return node.parameters.some((param) => ts.isIdentifier(param.name) && param.name.text === name)
  }
  if (ts.isCatchClause(node) && node.variableDeclaration && ts.isIdentifier(node.variableDeclaration.name)) {
    return node.variableDeclaration.name.text === name
  }
  return false
}

function declarationOf(node: ts.Identifier): boolean {
  const parent = node.parent
  if (ts.isVariableDeclaration(parent) && parent.name === node) return true
  if (ts.isParameter(parent) && parent.name === node) return true
  if (ts.isBindingElement(parent) && parent.name === node) return true
  if (ts.isFunctionDeclaration(parent) && parent.name === node) return true
  if (ts.isImportSpecifier(parent) || ts.isImportClause(parent) || ts.isNamespaceImport(parent)) return true
  return false
}

function allowedUse(node: ts.Identifier): boolean {
  let current: ts.Node = node
  let parent = node.parent
  while (
    parent &&
    (ts.isParenthesizedExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isTypeAssertionExpression(parent) ||
      ts.isNonNullExpression(parent) ||
      ts.isSatisfiesExpression(parent))
  ) {
    current = parent
    parent = parent.parent
  }
  if (!parent) return false
  if (ts.isThrowStatement(parent) && parent.expression === current) return true
  if (
    ts.isBinaryExpression(parent) &&
    parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword &&
    parent.left === current
  ) {
    return true
  }
  if (ts.isCallExpression(parent) && parent.arguments.some((arg) => arg === current)) {
    const name = callName(parent.expression)
    return name !== null && ALLOWED_CALLEES.has(name)
  }
  return false
}

function checkCaughtBody(rel: string, body: ts.Node, name: string, hits: string[], sf: ts.SourceFile) {
  const walk = (node: ts.Node, shadowed: boolean) => {
    const nextShadow = shadowed || (node !== body && bindingShadows(node, name))
    if (!nextShadow && ts.isIdentifier(node) && node.text === name && !declarationOf(node)) {
      const parent = node.parent
      const propertyName =
        (parent && ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (parent && ts.isPropertyAssignment(parent) && parent.name === node) ||
        (parent && ts.isJsxAttribute(parent) && parent.name === node) ||
        (parent && ts.isBindingElement(parent) && parent.propertyName === node)
      const bindingName =
        parent && ts.isBindingElement(parent) && parent.name === node
      if (!propertyName && !bindingName && !allowedUse(node)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        hits.push(`${rel}:${line}: caught error used outside messageForUser, logError, instanceof or throw`)
      }
    }
    ts.forEachChild(node, (child) => walk(child, nextShadow))
  }
  walk(body, false)
}

function catchBinding(clause: ts.CatchClause): { name: string | null; patterned: boolean } {
  const decl = clause.variableDeclaration
  if (!decl) return { name: null, patterned: false }
  if (ts.isIdentifier(decl.name)) return { name: decl.name.text, patterned: false }
  return { name: null, patterned: true }
}

function callbackBinding(node: ts.ArrowFunction | ts.FunctionExpression): {
  name: string | null
  patterned: boolean
} {
  const param = node.parameters[0]
  if (!param) return { name: null, patterned: false }
  if (ts.isIdentifier(param.name)) return { name: param.name.text, patterned: false }
  return { name: null, patterned: true }
}

export function checkUserMessageSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  if (rel === "lib/ui/user-message.ts" || rel === "lib/log-error.ts") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []

  visit(parsed.sf, (node) => {
    if (ts.isCatchClause(node)) {
      const binding = catchBinding(node)
      if (binding.patterned) {
        hits.push(`${rel}: caught error used outside messageForUser, logError, instanceof or throw`)
        return
      }
      if (binding.name) checkCaughtBody(rel, node.block, binding.name, hits, parsed.sf)
      return
    }
    if (!ts.isCallExpression(node)) return
    const callee = node.expression
    if (!ts.isPropertyAccessExpression(callee) || callee.name.text !== "catch") return
    const handler = node.arguments[0]
    if (!handler) return
    if (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) {
      const binding = callbackBinding(handler)
      if (binding.patterned) {
        hits.push(`${rel}: caught error used outside messageForUser, logError, instanceof or throw`)
        return
      }
      if (binding.name) checkCaughtBody(rel, handler.body, binding.name, hits, parsed.sf)
      return
    }
    hits.push(`${rel}: caught error used outside messageForUser, logError, instanceof or throw`)
  })
  return [...new Set(hits)]
}

const brokenAssign = `
export function save() {
  try { return 1 } catch (error) {
    let m = ""
    m = error.message
    return m
  }
}
`
const brokenTemplate = `
export function save() {
  try { return 1 } catch (error) {
    return \`Failed: \${error}\`
  }
}
`
const brokenSet = `
export function save(setError: (value: string) => void) {
  try { return 1 } catch (err) {
    setError(err.message)
  }
}
`
const brokenPromise = `
export function save() {
  return Promise.reject(new Error("x")).catch((e) => ({ error: e.message }))
}
`
const brokenHelper = `
function readMessage(error: unknown) { return (error as Error).message }
export function save() {
  try { return 1 } catch (error) {
    return readMessage(error)
  }
}
`
const brokenConsole = `
export function save() {
  try { return 1 } catch (error) {
    console.error("save failed", error)
  }
}
`
const brokenMessage = `
export function save() {
  try { return 1 } catch (error) {
    return error instanceof Error ? error.message : "Couldn't save. Try again."
  }
}
`
const correct = `
import { messageForUser } from "@/lib/ui/user-message"
import { logError } from "@/lib/log-error"
export function save() {
  try { return 1 } catch (error) {
    if (error instanceof Error) logError("save failed", error)
    else logError("save failed", error)
    return messageForUser(error, "Couldn't save. Try again.")
  }
}
export function again() {
  return Promise.resolve().catch((error) => {
    throw error
  })
}
`

assert.ok(checkUserMessageSource("lib/broken-assign.ts", brokenAssign).length > 0)
assert.ok(checkUserMessageSource("lib/broken-template.ts", brokenTemplate).length > 0)
assert.ok(checkUserMessageSource("lib/broken-set.ts", brokenSet).length > 0)
assert.ok(checkUserMessageSource("lib/broken-promise.ts", brokenPromise).length > 0)
assert.ok(checkUserMessageSource("lib/broken-helper.ts", brokenHelper).length > 0)
assert.ok(checkUserMessageSource("lib/broken-console.ts", brokenConsole).length > 0)
assert.ok(checkUserMessageSource("lib/broken.ts", brokenMessage).length > 0)
assert.deepEqual(checkUserMessageSource("lib/ok.ts", correct), [])
console.log("broken assigned message:", checkUserMessageSource("lib/broken-assign.ts", brokenAssign).join(" | "))
console.log("broken template:", checkUserMessageSource("lib/broken-template.ts", brokenTemplate).join(" | "))
console.log("broken setError:", checkUserMessageSource("lib/broken-set.ts", brokenSet).join(" | "))
console.log("broken promise catch:", checkUserMessageSource("lib/broken-promise.ts", brokenPromise).join(" | "))
console.log("broken helper:", checkUserMessageSource("lib/broken-helper.ts", brokenHelper).join(" | "))
console.log("broken console:", checkUserMessageSource("lib/broken-console.ts", brokenConsole).join(" | "))
console.log("broken caught message:", checkUserMessageSource("lib/broken.ts", brokenMessage).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkUserMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `User message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("user-message-guard.selftest.ts: ok")
