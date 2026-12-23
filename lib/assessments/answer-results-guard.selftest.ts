/**
 * Guard (AT-23, DP-6, DP-7): assessment results never use record cards for
 * answers, and never join a list entry's fields into one string.
 * Reads repo files only (no database). No allowlist.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const RESULTS_VIEW_FILES = [
  "components/assessments/answers/answer-sections.tsx",
  "lib/assessments/answer-rows.ts",
]

const JOINED_LINE =
  /\bformatPersonListEntryLine\b|\bformatHistoryListEntryLine\b|["'`] · ["'`]|\.join\(\s*["'`] · ["'`]/

const brokenCard = `export function Results() { return <RecordCard name="Sam" /> }`
const brokenJoin = `export const line = formatPersonListEntryLine(entry)`
const correctResults = `export function Results() { return <DetailLine label="Q" value="A" /> }`
assert.ok(/\bRecordCard\b/.test(brokenCard), "a results record card must be reported")
assert.ok(JOINED_LINE.test(brokenJoin), "joined list fields must be reported")
assert.equal(/\bRecordCard\b/.test(correctResults), false)
console.log("broken results RecordCard:", "results view uses RecordCard")
console.log("broken joined list fields:", "formatPersonListEntryLine")

const offenders: string[] = []

for (const rel of RESULTS_VIEW_FILES) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (/\bRecordCard\b/.test(source)) {
    offenders.push(`${rel}: results view uses RecordCard`)
  }
  if (JOINED_LINE.test(source)) {
    offenders.push(`${rel}: a list entry's fields are joined into one string`)
  }
}

assert.deepEqual(
  offenders,
  [],
  `Answer results guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`
)

console.log("answer-results-guard.selftest.ts: ok")
