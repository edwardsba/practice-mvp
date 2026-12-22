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
  supervisingProfessionalId: null,
})

check("invalid takingMedication becomes null and clears the id", sanitizeMedicationSupervision({
  takingMedication: "maybe",
  supervisingProfessionalId: "p1",
}), {
  takingMedication: null,
  supervisingProfessionalId: null,
})

check("no clears the prescribing doctor", sanitizeMedicationSupervision({
  takingMedication: "no",
  supervisingProfessionalIds: ["p1", "p2"],
}), {
  takingMedication: "no",
  supervisingProfessionalId: null,
})

check("old shape with none", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalIds: [],
}), {
  takingMedication: "yes",
  supervisingProfessionalId: null,
})

check("old shape with one id", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalIds: [" p1 "],
}), {
  takingMedication: "yes",
  supervisingProfessionalId: "p1",
})

check("old shape with two ids keeps the first that is still a client professional", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalIds: ["gone", "p2", "p1"],
}, ["p1", "p2"]), {
  takingMedication: "yes",
  supervisingProfessionalId: "p2",
})

check("old shape with two ids and no professional list keeps the first", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalIds: ["p1", "p2"],
}), {
  takingMedication: "yes",
  supervisingProfessionalId: "p1",
})

check("new shape", sanitizeMedicationSupervision({
  takingMedication: "yes",
  supervisingProfessionalId: "p1",
  supervisingProfessionalIds: ["p2"],
}), {
  takingMedication: "yes",
  supervisingProfessionalId: "p1",
})

// --- 2. Summary row formatting ---
check(
  "not recorded returns null",
  formatMedicationSupervisionValue({ takingMedication: null, supervisingProfessionalId: null }, [drA]),
  null
)
check(
  "no returns No",
  formatMedicationSupervisionValue({ takingMedication: "no", supervisingProfessionalId: null }, [drA]),
  "No"
)
check(
  "yes without a prescribing doctor returns Yes",
  formatMedicationSupervisionValue({ takingMedication: "yes", supervisingProfessionalId: null }, [drA]),
  "Yes"
)
check(
  "yes with one prescribing doctor",
  formatMedicationSupervisionValue(
    { takingMedication: "yes", supervisingProfessionalId: "p1" },
    [drA, drB]
  ),
  "Yes · prescribed by Dr Harry TestDoc"
)

// --- 3. Treating professionals Supervises line ---
const activeMed = { takingMedication: "yes" as const, supervisingProfessionalId: "p1" }
check("prescribing doctor gets Supervises medication", formatSupervisesLine(activeMed, "p1"), "Supervises medication")
check("other professional gets empty string", formatSupervisesLine(activeMed, "p2"), "")
check(
  "not taking medication gets empty string",
  formatSupervisesLine({ takingMedication: "no", supervisingProfessionalId: "p1" }, "p1"),
  ""
)
check("null record gets empty string", formatSupervisesLine(null, "p1"), "")

// --- 4. New treatment plan pre-fill ---
check(
  "pre-fill when yes and one prescribing doctor chosen",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "yes", supervisingProfessionalId: "p1" },
    [drA, drB]
  ),
  { supervised: true, supervisorName: "Dr Harry TestDoc (GP)" }
)
check(
  "pre-fill when yes but no doctor chosen → not supervised",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "yes", supervisingProfessionalId: null },
    [drA]
  ),
  { supervised: false, supervisorName: null }
)
check(
  "pre-fill when no → not supervised",
  medicationSupervisionForTreatmentPlan(
    { takingMedication: "no", supervisingProfessionalId: "p1" },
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
check(
  "saved treatment plan text is kept as stored",
  formatTreatmentPlanMedicationLine({
    supervised: true,
    supervisorName: "Dr Harry TestDoc (GP); Dr Sam Psych (Psychiatrist)",
  }),
  "Medication supervised: Yes, by Dr Harry TestDoc (GP); Dr Sam Psych (Psychiatrist)"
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
