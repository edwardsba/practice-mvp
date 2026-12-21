/**
 * DB-free: planIntakeChanges for the intake client form.
 */

import assert from "node:assert/strict"

import {
  medicationJsonForIntakeAnswer,
  planIntakeChanges,
  type IntakeCurrent,
} from "@/lib/assessments/intake-apply"
import { serializePersonListEntry } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const current: IntakeCurrent = {
  client: {
    firstName: "Alex",
    preferredName: null,
    lastName: "Sample",
    dateOfBirth: null,
    email: "old@example.test",
    phone: "0400000000",
    address: null,
    reminderOptOut: false,
    preSessionOptOut: false,
  },
  medicareClaim: null,
  ndisClaim: null,
  emergencyContacts: [{ name: "Sam", phone: "0411111111" }],
  takingMedication: null,
}

const full: FormAnswers = {
  in_first_name: ["Alexa"],
  in_last_name: ["Sample"],
  in_preferred_name: ["Al"],
  in_date_of_birth: ["1990-01-02"],
  in_phone: ["0422222222"],
  in_email: ["new@example.test"],
  in_address: ["1 Test Street"],
  in_reminders: ["no"],
  in_pre_session: ["yes"],
  in_funding: ["medicare", "ndis", "insurance_claim", "private_health"],
  in_medicare_number: ["2123 45670 1"],
  in_medicare_irn: ["1"],
  in_medicare_expiry: ["2028-03"],
  in_ndis_number: ["430000000"],
  in_ndis_managed: ["plan_manager"],
  in_plan_manager: ["A plan manager"],
  in_claim_insurer: ["An insurer"],
  in_claim_number: ["ABC"],
  in_health_fund: ["A fund"],
  in_emergency_contacts: [
    serializePersonListEntry({
      firstName: "Sam",
      role: "Friend",
      phone: "0411111111",
    }),
    serializePersonListEntry({
      firstName: "Jo",
      role: "Sibling",
      phone: "0433333333",
    }),
  ],
  in_medication: ["yes"],
}

const planned = planIntakeChanges(full, current)

check("full set updates first name", planned.clientUpdates.firstName, "Alexa")
check("full set updates preferred name", planned.clientUpdates.preferredName, "Al")
check("full set updates date of birth", planned.clientUpdates.dateOfBirth, "1990-01-02")
check("full set updates phone", planned.clientUpdates.phone, "0422222222")
check("full set updates email", planned.clientUpdates.email, "new@example.test")
check("full set updates address", planned.clientUpdates.address, "1 Test Street")
check("unchanged last name is not rewritten", planned.clientUpdates.lastName, undefined)

check("reminders No sets reminder opt out", planned.clientUpdates.reminderOptOut, true)
check(
  "pre-session Yes clears pre-session opt out",
  planned.clientUpdates.preSessionOptOut,
  undefined
)

check("valid medicare creates a claim", planned.medicare?.action, "create")
check("medicare card stores digits", planned.medicare?.medicareCardNumber, "2123456701")
check("medicare expiry stored as YYYY-MM", planned.medicare?.medicareExpiry, "2028-03")

const legacyExpiry = planIntakeChanges(
  {
    in_funding: ["medicare"],
    in_medicare_number: ["2123456701"],
    in_medicare_irn: ["1"],
    in_medicare_expiry: ["03/2028"],
  },
  current
)
check(
  "older MM/YYYY expiry still stores as YYYY-MM",
  legacyExpiry.medicare?.medicareExpiry,
  "2028-03"
)

check("NDIS creates a claim", planned.ndis?.action, "create")
check("NDIS number is stored", planned.ndis?.insuranceReferenceNumber, "430000000")
check("plan manager maps to plan_managed", planned.ndis?.planManagement, "plan_managed")

check("insurance and private health create no claim", planned.insurerClaims, [])

check(
  "duplicate emergency contact is skipped",
  planned.emergencyContactsToAdd.map((row) => row.name),
  ["Jo"]
)

check("medication Yes is planned as yes", planned.takingMedication, "yes")

check(
  "previous first name is recorded",
  planned.audits.find((row) => row.field === "firstName")?.previous,
  "Alex"
)
check(
  "previous reminder value is recorded",
  planned.audits.find((row) => row.field === "reminderOptOut")?.previous,
  false
)
check(
  "new medicare previous card is null",
  planned.audits.find((row) => row.field === "medicareCardNumber")?.previous,
  null
)

const blanks = planIntakeChanges(
  {
    in_first_name: ["  "],
    in_last_name: [""],
    in_phone: [],
    in_email: ["   "],
    in_address: [""],
  },
  current
)
check("blanks never clear a field", blanks.clientUpdates, {})
check("blanks record no field change", blanks.audits, [])

const invalidMedicare = planIntakeChanges(
  {
    in_funding: ["medicare"],
    in_medicare_number: ["123"],
    in_medicare_irn: ["1"],
    in_medicare_expiry: ["2028-03"],
  },
  current
)
check("invalid Medicare number gives no claim change", invalidMedicare.medicare, null)

const selfManaged = planIntakeChanges(
  {
    in_funding: ["ndis"],
    in_ndis_number: ["430000001"],
    in_ndis_managed: ["self_managed"],
  },
  current
)
check("self managed maps to self_managed", selfManaged.ndis?.planManagement, "self_managed")

const insuranceOnly = planIntakeChanges(
  {
    in_funding: ["insurance_claim", "private_health"],
    in_claim_insurer: ["An insurer"],
    in_health_fund: ["A fund"],
  },
  current
)
check("insurance only creates no medicare claim", insuranceOnly.medicare, null)
check("insurance only creates no NDIS claim", insuranceOnly.ndis, null)
check("insurance only creates no insurer claim", insuranceOnly.insurerClaims, [])

const onFile: IntakeCurrent = {
  ...current,
  client: { ...current.client, dateOfBirth: "1990-01-02" },
  medicareClaim: {
    claimId: "med-1",
    medicareCardNumber: "2123456701",
    medicareIrn: "2",
    medicareExpiry: "2028-03",
  },
  ndisClaim: {
    claimId: "ndis-1",
    insuranceReferenceNumber: "430000000",
    planManagement: "plan_managed",
  },
  emergencyContacts: [
    {
      contactId: "ec-1",
      name: "Sam",
      role: "Friend",
      phone: "0411111111",
    },
    {
      contactId: "ec-2",
      name: "Pat",
      role: "Sibling",
      phone: "0422222222",
    },
  ],
}

const noNumbers = planIntakeChanges(
  {
    in_funding: ["medicare", "ndis"],
    in_ndis_managed: ["self_managed"],
  },
  onFile,
  "2026-12-14"
)
check("no Medicare numbers submitted gives no claim change", noNumbers.medicare, null)
check("no NDIS number and a changed plan management updates that claim", noNumbers.ndis, {
  action: "update",
  claimId: "ndis-1",
  insuranceReferenceNumber: "430000000",
  planManagement: "self_managed",
  planManagementOnly: true,
})
check(
  "plan management change is audited with the previous value",
  noNumbers.audits.find((row) => row.field === "planManagement")?.previous,
  "plan_managed"
)
check(
  "plan management change does not audit the NDIS number",
  noNumbers.audits.some((row) => row.field === "insuranceReferenceNumber"),
  false
)

const sameManagement = planIntakeChanges(
  {
    in_funding: ["ndis"],
    in_ndis_managed: ["plan_manager"],
  },
  onFile,
  "2026-12-14"
)
check(
  "no NDIS number and the same plan management gives no claim change",
  sameManagement.ndis,
  null
)

const noClaimNoNumber = planIntakeChanges(
  {
    in_funding: ["ndis"],
    in_ndis_managed: ["self_managed"],
  },
  current,
  "2026-12-14"
)
check("NDIS is never created without a number", noClaimNoNumber.ndis, null)

const editedContact = planIntakeChanges(
  {
    in_emergency_contacts: [
      serializePersonListEntry({
        firstName: "Sam",
        role: "Friend",
        phone: "0499999999",
        contactId: "ec-1",
      }),
      serializePersonListEntry({
        firstName: "Pat",
        role: "Sibling",
        phone: "0422222222",
        contactId: "ec-2",
      }),
    ],
  },
  onFile,
  "2026-12-14"
)
check("edited pre-filled contact updates it", editedContact.emergencyContactsToUpdate, [
  {
    contactId: "ec-1",
    name: "Sam",
    role: "Friend",
    phone: "0499999999",
  },
])
check("edited pre-filled contact is not added again", editedContact.emergencyContactsToAdd, [])

const removedContact = planIntakeChanges(
  {
    in_emergency_contacts: [
      serializePersonListEntry({
        firstName: "Sam",
        role: "Friend",
        phone: "0411111111",
        contactId: "ec-1",
      }),
    ],
  },
  onFile,
  "2026-12-14"
)
check(
  "removed pre-filled contact records the flag",
  removedContact.audits.some(
    (row) =>
      row.field === "emergencyContactRemovedByClient" && row.previous === "ec-2"
  ),
  true
)
check("removed pre-filled contact is not deleted", removedContact.emergencyContactsToUpdate, [])
check(
  "unchanged pre-filled contact creates nothing",
  removedContact.emergencyContactsToAdd,
  []
)

const futureDob = planIntakeChanges(
  { in_date_of_birth: ["2099-01-01"] },
  onFile,
  "2026-12-14"
)
check("a future date of birth is never written", futureDob.clientUpdates.dateOfBirth, undefined)

const keptOnFile = planIntakeChanges(
  {
    in_funding: ["medicare", "ndis"],
    in_medicare_number: ["on_file"],
    in_medicare_irn: ["on_file"],
    in_medicare_expiry: ["on_file"],
    in_ndis_number: ["on_file"],
    in_ndis_managed: ["plan_manager"],
  },
  onFile,
  "2026-12-14"
)
check("on_file makes no Medicare change", keptOnFile.medicare, null)
check("on_file keeps the NDIS number and plan management", keptOnFile.ndis, null)

const keptOnFilePlanChange = planIntakeChanges(
  {
    in_funding: ["ndis"],
    in_ndis_number: ["on_file"],
    in_ndis_managed: ["self_managed"],
  },
  onFile,
  "2026-12-14"
)
check(
  "on_file NDIS still updates changed plan management",
  keptOnFilePlanChange.ndis,
  {
    action: "update",
    claimId: "ndis-1",
    insuranceReferenceNumber: "430000000",
    planManagement: "self_managed",
    planManagementOnly: true,
  }
)

const medicationYes = planIntakeChanges(
  { in_medication: ["yes"] },
  { ...current, takingMedication: null }
)
check("Yes plans takingMedication as yes", medicationYes.takingMedication, "yes")
check(
  "Yes audits previous as null",
  medicationYes.audits.find((row) => row.field === "takingMedication")?.previous,
  null
)

const medicationNo = planIntakeChanges(
  { in_medication: ["no"] },
  { ...current, takingMedication: "yes" }
)
check("No plans takingMedication as no", medicationNo.takingMedication, "no")
check(
  "No clears supervisingProfessionalIds",
  medicationJsonForIntakeAnswer(
    { takingMedication: "yes", supervisingProfessionalIds: ["pro-1"] },
    "no"
  ),
  { takingMedication: "no", supervisingProfessionalIds: [] }
)
check(
  "Yes keeps existing supervisingProfessionalIds",
  medicationJsonForIntakeAnswer(
    { takingMedication: "no", supervisingProfessionalIds: ["pro-1"] },
    "yes"
  ),
  { takingMedication: "yes", supervisingProfessionalIds: ["pro-1"] }
)

const sameAsBooleanTrue = planIntakeChanges(
  { in_medication: ["yes"] },
  { ...current, takingMedication: true }
)
check(
  "current true compared with Yes is no change",
  sameAsBooleanTrue.takingMedication,
  null
)
check(
  "current true compared with Yes records no medication audit",
  sameAsBooleanTrue.audits.some((row) => row.field === "takingMedication"),
  false
)

const sameAsYesString = planIntakeChanges(
  { in_medication: ["yes"] },
  { ...current, takingMedication: "yes" }
)
check(
  'current "yes" compared with Yes is no change',
  sameAsYesString.takingMedication,
  null
)

const fromBooleanFalse = planIntakeChanges(
  { in_medication: ["yes"] },
  { ...current, takingMedication: false }
)
check(
  "current false compared with Yes plans yes",
  fromBooleanFalse.takingMedication,
  "yes"
)
check(
  "audit previous keeps the stored boolean",
  fromBooleanFalse.audits.find((row) => row.field === "takingMedication")
    ?.previous,
  false
)

console.log("intake-apply.selftest.ts: ok")
