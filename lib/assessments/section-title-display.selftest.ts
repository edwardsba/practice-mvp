/**
 * DB-free: strip leading "A. " from section titles for AT-10 display.
 */

import assert from "node:assert/strict"

import { stripSectionLetterPrefix } from "@/lib/assessments/section-title-display"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "LRAMP prefix stripped",
  stripSectionLetterPrefix("A. Reason for completing"),
  "Reason for completing"
)
check(
  "MSE plain title unchanged",
  stripSectionLetterPrefix("Mental state"),
  "Mental state"
)
check(
  "Presentation unchanged",
  stripSectionLetterPrefix("Presentation"),
  "Presentation"
)
check(
  "F. Final disposition",
  stripSectionLetterPrefix("F. Final disposition"),
  "Final disposition"
)
check("empty", stripSectionLetterPrefix(""), "")

console.log("section-title-display.selftest.ts: ok")
