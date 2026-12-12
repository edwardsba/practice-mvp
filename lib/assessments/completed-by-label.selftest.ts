/**
 * DB-free: results details card "Completed by" label (CL.2).
 */

import assert from "node:assert/strict"

import { completedByLabel } from "@/lib/assessments/completed-by-label"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "client",
  completedByLabel({ template: "questionnaire", completedBy: "client" }),
  "Completed by client"
)
check(
  "practitioner",
  completedByLabel({
    template: "practitioner_assessment",
    completedBy: "practitioner",
  }),
  "Completed by practitioner"
)
check(
  "imported is client",
  completedByLabel({ template: "imported", completedBy: "practitioner" }),
  "Completed by client"
)

console.log("completed-by-label.selftest.ts: ok")
