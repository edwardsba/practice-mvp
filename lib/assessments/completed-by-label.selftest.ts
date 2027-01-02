/**
 * DB-free: results details card "Completed by" label (CL.2).
 */

import assert from "node:assert/strict"

import { TB1_NAMES_BY_CODE } from "@/db/tb1-assessment-names"
import { completedByLabel } from "@/lib/assessments/completed-by-label"
import { importedCompletedBy } from "@/lib/assessments/result-summaries"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("client", completedByLabel("client"), "Completed by client")
check("practitioner", completedByLabel("practitioner"), "Completed by practitioner")
check("an imported self-report is the client's", importedCompletedBy("SAGE_SR_CORE"), "client")
check("an imported interview is the practitioner's", importedCompletedBy("NETSCID5"), "practitioner")
check("so is its personality interview", importedCompletedBy("NETSCID5_PD"), "practitioner")
check("one filled in here has no such rule", importedCompletedBy("PHQ9"), null)
for (const [code, names] of Object.entries(TB1_NAMES_BY_CODE)) {
  check(`${code} says who completed it only if imported`, importedCompletedBy(code) !== null, names.template === "imported")
}

console.log("completed-by-label.selftest.ts: ok")
