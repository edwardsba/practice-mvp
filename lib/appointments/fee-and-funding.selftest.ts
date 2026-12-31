import assert from "node:assert/strict"

import { feeAndFunding } from "@/lib/appointments/fee-and-funding"

type Appointment = Parameters<typeof feeAndFunding>[0]
const say = (over: Record<string, unknown>) =>
  feeAndFunding({
    appointmentTypeId: "t",
    appointmentTypeReferenceNumber: "80110",
    appointmentTypeFee: "250.00",
    appointmentTypeTax: "0.00",
    appointmentTypeTotal: "250.00",
    fundingApprovalId: "f",
    claimTypeName: "Medicare",
    approvalTypeName: "MHTP Initial",
    appointmentsAttended: 3,
    appointmentsApproved: 6,
    ...over,
  } as unknown as Appointment).map((part) => `${part.label}: ${part.value}`)

assert.deepEqual(say({}), ["Fee: $250.00 · Item 80110", "Funding: Medicare · MHTP Initial · 3/6 sessions used"])
assert.equal(
  say({ appointmentTypeTax: "25.00", appointmentTypeTotal: "275.00", appointmentTypeReferenceNumber: null })[0],
  "Fee: $275.00 · includes $25.00 tax"
)
assert.deepEqual(say({ appointmentTypeId: null, fundingApprovalId: null }), [
  "Fee: No appointment type selected.",
  "Funding: No funding approval linked to this appointment.",
])
console.log("fee-and-funding.selftest.ts: ok")
