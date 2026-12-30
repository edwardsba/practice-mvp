import assert from "node:assert/strict"

import {
  anyReferralRecorded,
  type ReferralFundingApprovalRow,
} from "@/lib/funding/referral-funding-card-props"

const approvals: ReferralFundingApprovalRow[] = [
  {
    fundingApprovalId: "fa1",
    claimId: "c1",
    fundingApprovalTypeId: "t1",
    approvalTypeName: "MHTP Initial",
    claimTypeName: "Medicare",
    startDate: "2026-01-01",
    endDate: "2026-06-01",
    appointmentsApproved: 6,
    appointmentsAttended: 1,
    approvalStatus: "active",
    referrerId: "p1",
    referrerTitle: "Dr",
    referrerFirstName: "Frank",
    referrerLastName: "Doctorson",
    referrerProfessionName: "GP",
    referralDate: "2025-12-01",
    referrerComments: null,
    referralSource: null,
    referrerRelationshipId: null,
    referrerOther: null,
    reportingRequirements: [],
  },
]

assert.equal(anyReferralRecorded(approvals), true)
assert.equal(anyReferralRecorded([]), false)

console.log("referral-funding-card.selftest.ts: ok")
