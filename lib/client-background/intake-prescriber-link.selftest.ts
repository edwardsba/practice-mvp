import assert from "node:assert/strict"

import {
  planIntakePrescriberLink,
  replacePrescribingDoctorCopy,
} from "@/lib/client-background/intake-prescriber-link"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "linking with none recorded sets the doctor",
  planIntakePrescriberLink(null, "p2", false),
  { status: "set", supervisingProfessionalId: "p2" }
)
check(
  "linking the same doctor leaves them",
  planIntakePrescriberLink("p1", "p1", false),
  { status: "unchanged", supervisingProfessionalId: "p1" }
)
check(
  "linking a different doctor without confirmation asks first",
  planIntakePrescriberLink("p1", "p2", false),
  { status: "needs-confirm", supervisingProfessionalId: "p1" }
)
check(
  "linking a different doctor with confirmation replaces",
  planIntakePrescriberLink("p1", "p2", true),
  { status: "set", supervisingProfessionalId: "p2" }
)
check(
  "replace copy uses the shared wording",
  replacePrescribingDoctorCopy("Dr A", "Dr B"),
  {
    title: "Replace the prescribing doctor?",
    description:
      "Dr A is recorded now. Dr B will replace them. Dr A stays in the client's professionals.",
    confirmLabel: "Replace",
  }
)

console.log("intake-prescriber-link.selftest.ts: ok")
