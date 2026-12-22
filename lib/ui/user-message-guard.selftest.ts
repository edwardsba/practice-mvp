/**
 * Guard (DT-4, PV-2): a caught error's message reaches the screen only through
 * messageForUser. Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

function catchName(clause: ts.CatchClause): string | null {
  const decl = clause.variableDeclaration
  if (!decl) return null
  if (ts.isIdentifier(decl.name)) return decl.name.text
  return null
}

function destructuredMessage(clause: ts.CatchClause): string | null {
  const decl = clause.variableDeclaration
  if (!decl || !ts.isObjectBindingPattern(decl.name)) return null
  for (const element of decl.name.elements) {
    const key =
      element.propertyName && ts.isIdentifier(element.propertyName)
        ? element.propertyName.text
        : ts.isIdentifier(element.name)
          ? element.name.text
          : ""
    if (key === "message" && ts.isIdentifier(element.name)) return element.name.text
  }
  return null
}

function insideMessageForUser(node: ts.Node): boolean {
  let current: ts.Node | undefined = node
  while (current) {
    if (
      ts.isCallExpression(current) &&
      ts.isIdentifier(current.expression) &&
      current.expression.text === "messageForUser"
    ) {
      return true
    }
    current = current.parent
  }
  return false
}

export function checkUserMessageSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  if (rel === "lib/ui/user-message.ts") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []

  visit(parsed.sf, (node) => {
    if (!ts.isCatchClause(node)) return
    const name = catchName(node)
    const destructured = destructuredMessage(node)
    visit(node.block, (inner) => {
      if (insideMessageForUser(inner)) return
      if (
        name &&
        ts.isPropertyAccessExpression(inner) &&
        ts.isIdentifier(inner.expression) &&
        inner.expression.text === name &&
        inner.name.text === "message"
      ) {
        hits.push(`${rel}: caught error message leaves the function`)
      }
      if (destructured && ts.isIdentifier(inner) && inner.text === destructured) {
        hits.push(`${rel}: caught error message leaves the function`)
      }
      if (
        name &&
        ts.isVariableDeclaration(inner) &&
        ts.isObjectBindingPattern(inner.name) &&
        inner.initializer &&
        ts.isIdentifier(ts.isAsExpression(inner.initializer) ? inner.initializer.expression : inner.initializer) &&
        (ts.isAsExpression(inner.initializer) ? inner.initializer.expression : inner.initializer).getText() === name
      ) {
        for (const element of inner.name.elements) {
          const key =
            element.propertyName && ts.isIdentifier(element.propertyName)
              ? element.propertyName.text
              : ts.isIdentifier(element.name)
                ? element.name.text
                : ""
          if (key === "message") hits.push(`${rel}: caught error message leaves the function`)
        }
      }
      if (
        name &&
        ts.isCallExpression(inner) &&
        ts.isIdentifier(inner.expression) &&
        inner.expression.text === "String" &&
        inner.arguments[0] &&
        ts.isIdentifier(inner.arguments[0]) &&
        inner.arguments[0].text === name
      ) {
        hits.push(`${rel}: caught error message leaves the function`)
      }
    })
  })
  return [...new Set(hits)]
}

const broken = `
export function save() {
  try { return 1 } catch (error) {
    return error instanceof Error ? error.message : "Couldn't save. Try again."
  }
}
`
const brokenDestructure = `
export function save() {
  try { return 1 } catch (error) {
    const { message } = error as { message: string }
    return message
  }
}
`
const brokenString = `
export function save() {
  try { return 1 } catch (error) {
    return String(error)
  }
}
`
const correct = `
import { messageForUser } from "@/lib/ui/user-message"
export function save() {
  try { return 1 } catch (error) {
    return messageForUser(error, "Couldn't save. Try again.")
  }
}
`

assert.ok(checkUserMessageSource("lib/broken.ts", broken).length > 0)
assert.ok(checkUserMessageSource("lib/broken-destructure.ts", brokenDestructure).length > 0)
assert.ok(checkUserMessageSource("lib/broken-string.ts", brokenString).length > 0)
assert.deepEqual(checkUserMessageSource("lib/ok.ts", correct), [])
console.log("broken caught message:", checkUserMessageSource("lib/broken.ts", broken).join(" | "))
console.log("broken destructured message:", checkUserMessageSource("lib/broken-destructure.ts", brokenDestructure).join(" | "))
console.log("broken String(error):", checkUserMessageSource("lib/broken-string.ts", brokenString).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkUserMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `User message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("user-message-guard.selftest.ts: ok")
