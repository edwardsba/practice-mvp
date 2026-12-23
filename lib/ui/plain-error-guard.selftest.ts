/**
 * Guard (DT-4, PV-2): wording for a person is a UserMessage. A failure only a
 * developer should see is an InternalError. A plain Error is neither.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

export function checkPlainErrorSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  if (rel.startsWith("lib/testing/")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  visit(parsed.sf, (node) => {
    if (!ts.isNewExpression(node)) return
    if (!ts.isIdentifier(node.expression) || node.expression.text !== "Error") return
    hits.push(`${rel}: plain Error`)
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
assert.deepEqual(checkPlainErrorSource("lib/ok-user.ts", correctUser), [])
assert.deepEqual(checkPlainErrorSource("lib/ok-internal.ts", correctInternal), [])
assert.deepEqual(checkPlainErrorSource("lib/example.selftest.ts", broken), [])
assert.deepEqual(checkPlainErrorSource("lib/testing/real-db.ts", broken), [])
console.log("broken plain Error:", checkPlainErrorSource("lib/broken.ts", broken).join(" | "))
console.log("broken bare Error:", checkPlainErrorSource("lib/broken-bare.ts", brokenBare).join(" | "))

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
