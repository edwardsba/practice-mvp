/**
 * Guard (DT-4, PV-2): wording for a person is a UserMessage. A failure only a
 * developer should see is an InternalError. A plain Error is neither.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, unwrapExpression, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

/**
 * Existing classes that still extend Error, with the reason they stay.
 * New classes extend UserMessage or InternalError.
 */
const ERROR_SUBCLASS_EXCEPTIONS: Record<string, string> = {
  AgreementAcceptanceNotFoundError:
    "PDF download uses this name to answer 404. The message is never shown.",
}

function heritageName(node: ts.Expression): string | null {
  const inner = unwrapExpression(node)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) return inner.name.text
  return null
}

export function checkPlainErrorSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  if (rel.startsWith("lib/testing/")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  visit(parsed.sf, (node) => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Error") {
      hits.push(`${rel}: plain Error`)
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Error") {
      hits.push(`${rel}: plain Error`)
    }
    if (ts.isThrowStatement(node)) {
      const thrown = unwrapExpression(node.expression)
      if (ts.isStringLiteral(thrown) || ts.isNoSubstitutionTemplateLiteral(thrown) || ts.isTemplateExpression(thrown)) {
        hits.push(`${rel}: throw text`)
      }
    }
    if (ts.isClassDeclaration(node) && node.heritageClauses) {
      for (const clause of node.heritageClauses) {
        if (clause.token !== ts.SyntaxKind.ExtendsKeyword) continue
        const base = clause.types[0]
        if (!base) continue
        if (heritageName(base.expression) !== "Error") continue
        if (rel === "lib/ui/user-message.ts") continue
        const name = node.name?.text ?? "(anonymous)"
        if (ERROR_SUBCLASS_EXCEPTIONS[name]) continue
        hits.push(`${rel}: class ${name} extends Error`)
      }
    }
  })
  return hits
}

const broken = `
export function fail() {
  throw new Error("Cannot delete: 3 active appointments use this type.")
}
`
const brokenBare = `
export function fail() {
  return new Error("PDF generation failed")
}
`
const brokenNoNew = `
export function fail() {
  throw Error("x")
}
`
const brokenThrowText = `
export function fail() {
  throw "text"
}
`
const brokenSubclass = `
export class X extends Error {}
`
const correctUser = `
import { UserMessage } from "@/lib/ui/user-message"
export function fail() {
  throw new UserMessage("Cannot delete: 3 active appointments use this type.")
}
`
const correctInternal = `
import { InternalError } from "@/lib/ui/user-message"
export function fail() {
  throw new InternalError("practice_mismatch")
}
`

assert.ok(checkPlainErrorSource("lib/broken.ts", broken).length > 0)
assert.ok(checkPlainErrorSource("lib/broken-bare.ts", brokenBare).length > 0)
assert.ok(checkPlainErrorSource("lib/broken-no-new.ts", brokenNoNew).length > 0)
assert.ok(checkPlainErrorSource("lib/broken-throw-text.ts", brokenThrowText).length > 0)
assert.ok(checkPlainErrorSource("lib/broken-subclass.ts", brokenSubclass).length > 0)
assert.deepEqual(checkPlainErrorSource("lib/ok-user.ts", correctUser), [])
assert.deepEqual(checkPlainErrorSource("lib/ok-internal.ts", correctInternal), [])
assert.deepEqual(checkPlainErrorSource("lib/example.selftest.ts", broken), [])
assert.deepEqual(checkPlainErrorSource("lib/testing/real-db.ts", broken), [])
assert.deepEqual(
  checkPlainErrorSource(
    "lib/ui/user-message.ts",
    `export class UserMessage extends Error { constructor(message: string) { super(message) } }`
  ),
  []
)
assert.deepEqual(
  checkPlainErrorSource(
    "lib/agreement/pdf-download-error.ts",
    `export class AgreementAcceptanceNotFoundError extends Error { constructor() { super("x") } }`
  ),
  []
)
console.log("broken plain Error:", checkPlainErrorSource("lib/broken.ts", broken).join(" | "))
console.log("broken bare Error:", checkPlainErrorSource("lib/broken-bare.ts", brokenBare).join(" | "))
console.log("broken Error without new:", checkPlainErrorSource("lib/broken-no-new.ts", brokenNoNew).join(" | "))
console.log("broken throw text:", checkPlainErrorSource("lib/broken-throw-text.ts", brokenThrowText).join(" | "))
console.log("broken class extends Error:", checkPlainErrorSource("lib/broken-subclass.ts", brokenSubclass).join(" | "))
for (const [name, reason] of Object.entries(ERROR_SUBCLASS_EXCEPTIONS)) {
  assert.ok(reason.trim().length > 0, `exception reason required for ${name}`)
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkPlainErrorSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(
  offenders,
  [],
  `Plain Error guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`
)
console.log("plain-error-guard.selftest.ts: ok")
