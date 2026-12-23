/**
 * Guard over the guards (GU-10): every *-guard.selftest.ts runs broken examples.
 * Reads repo files only.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, walkRepo } from "@/lib/ui/guard-tools"

export function guardHasBrokenExamples(source: string): boolean {
  return /\bbroken\b/i.test(source) && /assert\.(ok|equal|deepEqual|match)/.test(source)
}

const brokenGuard = `
import assert from "node:assert/strict"
assert.equal(1, 1)
`
const correctGuard = `
const broken = "a visible input"
assert.ok(check(broken).length > 0)
`
assert.equal(guardHasBrokenExamples(brokenGuard), false, "a guard with no broken examples must fail")
assert.equal(guardHasBrokenExamples(correctGuard), true)
console.log("broken guard with no examples:", "a guard with no broken examples must fail")

const missing: string[] = []
for (const rel of walkRepo()) {
  if (!rel.endsWith("-guard.selftest.ts")) continue
  if (rel === "lib/ui/guard-examples-guard.selftest.ts") continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (!guardHasBrokenExamples(source)) missing.push(rel)
}

assert.deepEqual(
  missing,
  [],
  `Guards with no broken examples:\n${missing.map((row) => `  - ${row}`).join("\n")}`
)
console.log("guard-examples-guard.selftest.ts: ok")
