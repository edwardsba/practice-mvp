/**
 * DB-free: intake professional first/last name rule (IN.2b.11 / IN.2b.12).
 * Test data only — no client identifiers.
 */

import assert from "node:assert/strict"

import {
  intakeProfessionalName,
  namePartsFromTypedName,
} from "@/lib/client-background/intake-professional-name"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("one word → last only", namePartsFromTypedName("Lee"), {
  title: null,
  firstName: "",
  lastName: "Lee",
})
check("title + one word → last only", namePartsFromTypedName("Dr Lee"), {
  title: "Dr",
  firstName: "",
  lastName: "Lee",
})
check("two words keep first and last", namePartsFromTypedName("Sarah Smith"), {
  title: null,
  firstName: "Sarah",
  lastName: "Smith",
})

check(
  "legacy undivided name uses one-word rule",
  intakeProfessionalName({ firstName: "Dr Lee" }),
  {
    title: "Dr",
    firstName: "",
    lastName: "Lee",
    display: "Dr Lee",
  }
)
check(
  "separate fields copy straight across",
  intakeProfessionalName({ firstName: "Sarah", lastName: "Smith" }),
  {
    title: null,
    firstName: "Sarah",
    lastName: "Smith",
    display: "Sarah Smith",
  }
)
check(
  "empty first with last name",
  intakeProfessionalName({ firstName: "", lastName: "Lee" }),
  {
    title: null,
    firstName: "",
    lastName: "Lee",
    display: "Lee",
  }
)
check(
  "lastName key present but empty is not legacy split",
  intakeProfessionalName({ firstName: "Dr Lee", lastName: "" }),
  {
    title: null,
    firstName: "Dr Lee",
    lastName: "",
    display: "Dr Lee",
  }
)

console.log("intake-professional-name.selftest.ts: ok")
