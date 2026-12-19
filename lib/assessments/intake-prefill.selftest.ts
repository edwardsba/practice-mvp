/**
 * DB-free: intake pre-fill keeps Medicare and NDIS numbers to their last three digits.
 */

import assert from "node:assert/strict"

import {
  buildIntakePrefill,
  DATE_OF_BIRTH_FUTURE_ERROR,
  dateOfBirthIsFuture,
  dateOfBirthNeedsCheck,
  INTAKE_ON_FILE_VALUE,
  intakeOnFileDisplay,
  markUnchangedOnFileAnswers,
} from "@/lib/assessments/intake-prefill"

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
  mainMedicalContact: {
    firstName: "",
    lastName: "Lee",
    organisation: "Junction Medical",
  },
  otherMedicalContacts: [
    {
      firstName: "Pat",
      lastName: "Chen",
      profession: "Physiotherapist",
      organisation: "City Physio",
    },
  ],
  takingMedication: "yes",
})

const serialised = JSON.stringify(result)
assert.equal(serialised.includes("2123456701"), false, "full Medicare number is not sent")
assert.equal(serialised.includes("430000000"), false, "full NDIS number is not sent")
assert.equal(
  result.medicareOnFile,
  "Card ending …701 · IRN 2 · expires Mar 2028"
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
assert.deepEqual(result.answers.in_has_gp, ["yes"])
assert.deepEqual(result.answers.in_gp_first_name, undefined)
assert.deepEqual(result.answers.in_gp_last_name, ["Lee"])
assert.deepEqual(result.answers.in_gp_clinic, ["Junction Medical"])

assert.equal(
  dateOfBirthNeedsCheck("1991-03-04", "1990-01-02", "2026-12-14"),
  "different"
)
assert.equal(
  dateOfBirthNeedsCheck("1990-01-02", "1990-01-02", "2026-12-14"),
  null
)
assert.equal(
  dateOfBirthNeedsCheck("2099-01-01", "1990-01-02", "2026-12-14"),
  null,
  "a future date is not a dialog case"
)
assert.equal(dateOfBirthIsFuture("2099-01-01", "2026-12-14"), true)
assert.equal(
  DATE_OF_BIRTH_FUTURE_ERROR,
  "Date of birth can't be in the future."
)

const unchanged = markUnchangedOnFileAnswers(
  { in_funding: ["medicare", "ndis"] },
  {
    medicareOnFile: true,
    medicareChanged: false,
    ndisOnFile: true,
    ndisChanged: false,
  }
)
assert.deepEqual(unchanged.in_medicare_number, [INTAKE_ON_FILE_VALUE])
assert.deepEqual(unchanged.in_medicare_irn, [INTAKE_ON_FILE_VALUE])
assert.deepEqual(unchanged.in_medicare_expiry, [INTAKE_ON_FILE_VALUE])
assert.deepEqual(unchanged.in_ndis_number, [INTAKE_ON_FILE_VALUE])

const afterChange = markUnchangedOnFileAnswers(
  {
    in_funding: ["medicare", "ndis"],
    in_medicare_number: ["2123456701"],
    in_medicare_irn: ["2"],
    in_medicare_expiry: ["2028-03"],
    in_ndis_number: ["430000111"],
  },
  {
    medicareOnFile: true,
    medicareChanged: true,
    ndisOnFile: true,
    ndisChanged: true,
  }
)
assert.deepEqual(afterChange.in_medicare_number, ["2123456701"])
assert.deepEqual(afterChange.in_ndis_number, ["430000111"])
assert.equal(intakeOnFileDisplay("on_file"), "On file, not changed")
assert.equal(intakeOnFileDisplay("2123456701"), "2123456701")

console.log("intake-prefill.selftest.ts: ok")
