/**
 * DB-free: NDIS claim facts on the interview and Background page.
 */

import assert from "node:assert/strict"

import { claimGroupFactLines } from "@/lib/client-background/interview-section-1-4-facts"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "NDIS shows number, plan management and plan manager",
  claimGroupFactLines(
    [
      {
        claimId: "c2",
        claimTypeName: "NDIS",
        claimTypeCode: "ndis",
        insuranceReferenceNumber: "430000000",
        planManagement: "plan_managed",
        insuranceOrganisationName: "Plan Partners",
        approvals: [],
      },
    ],
    "ndis"
  ),
  ["NDIS number 430000000 · Plan managed · Plan Partners"]
)

check(
  "NDIS self-managed omits a missing plan manager",
  claimGroupFactLines(
    [
      {
        claimId: "c2",
        claimTypeName: "NDIS",
        claimTypeCode: "ndis",
        insuranceReferenceNumber: "430000000",
        planManagement: "self_managed",
        approvals: [],
      },
    ],
    "ndis"
  ),
  ["NDIS number 430000000 · Self-managed"]
)

check(
  "insurer claims keep Ref",
  claimGroupFactLines(
    [
      {
        claimId: "c3",
        claimTypeName: "WorkCover",
        claimTypeCode: "insurer",
        insuranceOrganisationName: "Sample Insurer",
        insuranceReferenceNumber: "WC-1",
        approvals: [],
      },
    ],
    "insurer"
  ),
  ["WorkCover · Sample Insurer · Ref WC-1"]
)

console.log("interview-ndis-facts.selftest.ts: ok")
