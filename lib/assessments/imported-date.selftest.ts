/**
 * DB-free: Imported Date completed validation (AT-17).
 */

import assert from "node:assert/strict"

import { validateImportedAssessmentDate } from "@/lib/assessments/imported-date"
import { addDaysToDate, todayDateInput } from "@/lib/dates/practice-time"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const today = todayDateInput()
const yesterday = addDaysToDate(today, -1)
const tomorrow = addDaysToDate(today, 1)

check("today ok", validateImportedAssessmentDate(today), null)
check("yesterday ok", validateImportedAssessmentDate(yesterday), null)
check(
  "tomorrow rejected",
  validateImportedAssessmentDate(tomorrow),
  "The date can't be in the future."
)
check(
  "invalid format",
  validateImportedAssessmentDate("11/12/2026"),
  "Enter a valid date."
)
check("empty rejected", validateImportedAssessmentDate(""), "Enter a valid date.")

console.log("imported-date.selftest.ts: ok")
