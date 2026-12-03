import assert from "node:assert/strict"

import {
  formatMedicationSupervisionValue,
  formatTreatmentPlanMedicationLine,
  medicationSupervisionForTreatmentPlan,
  sanitizeMedicationSupervision,
} from "@/lib/client-background/medication"
import { sanitizeIdentity } from "@/lib/client-background/sanitize"
import { formatSupervisesLine } from "@/lib/medical-contacts/rules"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const drA = {
  professionalId: "p1",
  title: "Dr",
  firstName: "Harry",
  lastName: "TestDoc",
  professionName: "GP",
}
const drB = {
  professionalId: "p2",
  title: "Dr",
  firstName: "Sam",
  lastName: "Psych",
  professionName: "Psychiatrist",
}

// --- 1. Central record parsing ---
check("null parses to empty record", sanitizeMedicationSupervision(null), {
  takingMedication: null,
  supervisingProfessionalIds: [],
})

check("invalid takingMedication becomes null and clears ids", sanitizeMedicationSupervision({
  takingMedication: "maybe",
  supervisingProfessionalIds: ["p1"],
}), {
  takingMedication: null,
  supervisingProfessionalIds: [],
})

check("no clears supervisingProfessionalIds", sanitizeMedicationSupervision({
  takingMedication: "no",
  supervisingProfessionalIds: ["p1", "p2"],
}), {
  takingMedication: "no",
  supervisingProfessionalIds: [],
})

check("yes keeps deduplicated trimmed ids", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalIds: [" p1 ", "", "p1", "p2", 42],
}), {
  takingMedication: "yes",
  supervisingProfessionalIds: ["p1", "p2"],
})

// --- 2. Summary row formatting ---
check(
  "not recorded returns null",
  formatMedicationSupervisionValue({ takingMedication: null, supervisingProfessionalIds: [] }, [drA]),
  null
)
check(
  "no returns No",
  formatMedicationSupervisionValue({ takingMedication: "no", supervisingProfessionalIds: [] }, [drA]),
  "No"
)
check(
  "yes without supervisor returns Yes",
  formatMedicationSupervisionValue({ takingMedication: "yes", supervisingProfessionalIds: [] }, [drA]),
  "Yes"
)
check(
  "yes with one supervisor",
  formatMedicationSupervisionValue(
    { takingMedication: "yes", supervisingProfessionalIds: ["p1"] },
    [drA, drB]
  ),
  "Yes · supervised by Dr Harry TestDoc"
)
check(
  "yes with multiple supervisors",
  formatMedicationSupervisionValue(
    { takingMedication: "yes", supervisingProfessionalIds: ["p1", "p2"] },
    [drA, drB]
  ),
  "Yes · supervised by Dr Harry TestDoc, Dr Sam Psych"
)

// --- 3. Treating professionals Supervises line ---
const activeMed = { takingMedication: "yes" as const, supervisingProfessionalIds: ["p1"] }
check("supervising professional gets Supervises medication", formatSupervisesLine(activeMed, "p1"), "Supervises medication")
check("other professional gets empty string", formatSupervisesLine(activeMed, "p2"), "")
check(
  "not taking medication gets empty string",
  formatSupervisesLine({ takingMedication: "no", supervisingProfessionalIds: ["p1"] }, "p1"),
  ""
)
check("null record gets empty string", formatSupervisesLine(null, "p1"), "")

// --- 4. New treatment plan pre-fill ---
check(
  "pre-fill when yes and one supervisor chosen",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "yes", supervisingProfessionalIds: ["p1"] },
    [drA, drB]
  ),
  { supervised: true, supervisorName: "Dr Harry TestDoc (GP)" }
)
check(
  "pre-fill when yes and multiple supervisors chosen",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "yes", supervisingProfessionalIds: ["p1", "p2"] },
    [drA, drB]
  ),
  {
    supervised: true,
    supervisorName: "Dr Harry TestDoc (GP); Dr Sam Psych (Psychiatrist)",
  }
)
check(
  "pre-fill when yes but no supervisor chosen → not supervised",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "yes", supervisingProfessionalIds: [] },
    [drA]
  ),
  { supervised: false, supervisorName: null }
)
check(
  "pre-fill when no → not supervised",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "no", supervisingProfessionalIds: ["p1"] },
    [drA]
  ),
  { supervised: false, supervisorName: null }
)
check(
  "pre-fill when null → not supervised",
  medicationSupervisionForTreatmentPlan(null, [drA]),
  { supervised: false, supervisorName: null }
)
check(
  "format treatment plan line supervised",
  formatTreatmentPlanMedicationLine({
    supervised: true,
    supervisorName: "Dr Harry TestDoc (GP)",
  }),
  "Medication supervised: Yes, by Dr Harry TestDoc (GP)"
)
check(
  "format treatment plan line not supervised",
  formatTreatmentPlanMedicationLine({ supervised: false, supervisorName: null }),
  "Medication supervised: No"
)

// --- 5. New IdentityFields sanitization (existing records keep text with null Yes/No) ---
const legacyIdentity = sanitizeIdentity({
  sex: "Female",
  raceEthnicity: "Greek Australian",
  primaryLanguage: "Greek",
  religion: "Orthodox",
})
check("legacy identity defaults new Yes/No fields to null and preserves existing text", {
  bornInAustralia: legacyIdentity.bornInAustralia,
  countryOfBirth: legacyIdentity.countryOfBirth,
  ageOnArrival: legacyIdentity.ageOnArrival,
  aboriginalTorresStrait: legacyIdentity.aboriginalTorresStrait,
  culturalBackgroundYesNo: legacyIdentity.culturalBackgroundYesNo,
  raceEthnicity: legacyIdentity.raceEthnicity,
  languageOtherThanEnglish: legacyIdentity.languageOtherThanEnglish,
  primaryLanguage: legacyIdentity.primaryLanguage,
  religionYesNo: legacyIdentity.religionYesNo,
  religion: legacyIdentity.religion,
}, {
  bornInAustralia: null,
  countryOfBirth: "",
  ageOnArrival: null,
  aboriginalTorresStrait: null,
  culturalBackgroundYesNo: null,
  raceEthnicity: "Greek Australian",
  languageOtherThanEnglish: null,
  primaryLanguage: "Greek",
  religionYesNo: null,
  religion: "Orthodox",
})

const bornOverseas = sanitizeIdentity({
  bornInAustralia: false,
  countryOfBirth: "New Zealand",
  ageOnArrival: 14,
  aboriginalTorresStrait: "prefer_not_to_say",
  culturalBackgroundYesNo: false,
  raceEthnicity: "Should clear",
  languageOtherThanEnglish: false,
  primaryLanguage: "Should clear",
  religionYesNo: false,
  religion: "Should clear",
})
check("born overseas keeps country and age; explicit No clears Which text", {
  bornInAustralia: bornOverseas.bornInAustralia,
  countryOfBirth: bornOverseas.countryOfBirth,
  ageOnArrival: bornOverseas.ageOnArrival,
  aboriginalTorresStrait: bornOverseas.aboriginalTorresStrait,
  raceEthnicity: bornOverseas.raceEthnicity,
  primaryLanguage: bornOverseas.primaryLanguage,
  religion: bornOverseas.religion,
}, {
  bornInAustralia: false,
  countryOfBirth: "New Zealand",
  ageOnArrival: 14,
  aboriginalTorresStrait: "prefer_not_to_say",
  raceEthnicity: "",
  primaryLanguage: "",
  religion: "",
})

console.log("medication.selftest.ts: ok")
