/**
 * DB-free: intake pre-fill keeps Medicare and NDIS numbers to their last three digits.
 */

import assert from "node:assert/strict"

import { buildIntakePrefill } from "@/lib/assessments/intake-prefill"

const result = buildIntakePrefill({
  firstName: "Alex",
  lastName: "Sample",
  preferredName: "Al",
  dateOfBirth: "1990-01-02",
  phone: "0400000000",
  email: "alex@example.test",
  address: "1 Test Street",
  reminderOptOut: true,
  preSessionOptOut: false,
  medicare: {
    cardNumber: "2123456701",
    irn: "2",
    expiry: "2028-03",
  },
  ndis: {
    number: "430000000",
    planManagement: "plan_managed",
  },
  emergencyContacts: [
    {
      contactId: "contact-1",
      name: "Sam",
      role: "Friend",
      phone: "0411111111",
    },
  ],
  mainMedicalContact: { name: "Dr Lee", organisation: "Junction Medical" },
  otherMedicalContacts: [
    { name: "Pat Chen", profession: "Physiotherapist", organisation: "City Physio" },
  ],
  takingMedication: "yes",
})

const serialised = JSON.stringify(result)
assert.equal(serialised.includes("2123456701"), false, "full Medicare number is not sent")
assert.equal(serialised.includes("430000000"), false, "full NDIS number is not sent")
assert.equal(
  result.medicareOnFile,
  "Card ending …701 · IRN 2 · expires 03/2028"
)
assert.equal(result.ndisOnFile, "NDIS number ending …000")
assert.equal(result.answers.in_medicare_number, undefined)
assert.equal(result.answers.in_ndis_number, undefined)
assert.deepEqual(result.answers.in_funding, ["medicare", "ndis"])
assert.deepEqual(result.answers.in_reminders, ["no"])
assert.deepEqual(result.answers.in_pre_session, ["yes"])
assert.deepEqual(result.answers.in_ndis_managed, ["plan_manager"])
assert.equal(result.prefilledDateOfBirth, "1990-01-02")
assert.deepEqual(result.answers.in_medication, ["yes"])

console.log("intake-prefill.selftest.ts: ok")
