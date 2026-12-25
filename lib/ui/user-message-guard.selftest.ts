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

/** Named files that still return a service's own error text. Ben chooses the wording. */
const SERVICE_ERROR_EXCEPTIONS: Record<string, string> = {
  "app/login/page.tsx": "Login still shows the sign-in service's own message. Ben chooses the fallback wording.",
  "app/api/practitioner/signature/route.ts":
    "Signature upload still returns the storage service's own message. Ben chooses the fallback wording.",
  "lib/agreement/store-agreement-pdf.ts":
    "Agreement PDF upload is listed with login and signature upload. Ben chooses the fallback wording.",
}

function serviceErrorNames(parsed: ReturnType<typeof parseSource>): Set<string> {
  const names = new Set<string>()
  visit(parsed.sf, (node) => {
    if (!ts.isVariableDeclaration(node) || !node.initializer) return
    const init = unwrap(node.initializer)
    if (!ts.isAwaitExpression(init)) return
    if (ts.isObjectBindingPattern(node.name)) {
      for (const el of node.name.elements) {
        const prop = el.propertyName && ts.isIdentifier(el.propertyName) ? el.propertyName.text : null
        const local = ts.isIdentifier(el.name) ? el.name.text : null
        if ((prop === "error" || (!prop && local === "error")) && local) names.add(local)
      }
    }
  })
  return names
}

function checkServiceErrorMessages(rel: string, parsed: ReturnType<typeof parseSource>, hits: string[]) {
  if (SERVICE_ERROR_EXCEPTIONS[rel]) return
  const names = serviceErrorNames(parsed)
  if (names.size === 0) return
  visit(parsed.sf, (node) => {
    if (!ts.isPropertyAccessExpression(node) || node.name.text !== "message") return
    const object = unwrap(node.expression)
    if (ts.isIdentifier(object) && names.has(object.text)) {
      hits.push(`${rel}: service error returned without a catch`)
    }
  })
}

export function checkUserMessageSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (rel.startsWith("lib/testing/")) return []
  if (rel === "lib/ui/user-message.ts" || rel === "lib/log-error.ts") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  checkServiceErrorMessages(rel, parsed, hits)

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
const brokenService = `
export async function save() {
  const { error } = await upload()
  return { error: error.message }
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
assert.ok(checkUserMessageSource("lib/broken-service.ts", brokenService).length > 0)
assert.deepEqual(checkUserMessageSource("lib/ok.ts", correct), [])
assert.deepEqual(checkUserMessageSource("app/login/page.tsx", brokenService), [])
console.log("broken assigned message:", checkUserMessageSource("lib/broken-assign.ts", brokenAssign).join(" | "))
console.log("broken template:", checkUserMessageSource("lib/broken-template.ts", brokenTemplate).join(" | "))
console.log("broken setError:", checkUserMessageSource("lib/broken-set.ts", brokenSet).join(" | "))
console.log("broken promise catch:", checkUserMessageSource("lib/broken-promise.ts", brokenPromise).join(" | "))
console.log("broken helper:", checkUserMessageSource("lib/broken-helper.ts", brokenHelper).join(" | "))
console.log("broken console:", checkUserMessageSource("lib/broken-console.ts", brokenConsole).join(" | "))
console.log("broken caught message:", checkUserMessageSource("lib/broken.ts", brokenMessage).join(" | "))
console.log("broken service error:", checkUserMessageSource("lib/broken-service.ts", brokenService).join(" | "))
for (const [path, reason] of Object.entries(SERVICE_ERROR_EXCEPTIONS)) {
  assert.ok(reason.trim().length > 0, `exception reason required for ${path}`)
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkUserMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `User message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("user-message-guard.selftest.ts: ok")
