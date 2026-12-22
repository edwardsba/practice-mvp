/**
 * Round BR.6: Personal details client-answer mapping for all new v5 keys
 * (four states: empty / same / different / skipped + in_person + none, plus legacy v4).
 */
import assert from "node:assert/strict"

import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import {
  emptyBackgroundSelfReportV2,
  parseBackgroundSelfReport,
} from "@/lib/background-questionnaire/parse"
import {
  formAtsiClientAnswerState,
  formTextClientAnswerState,
  formYesNoClientAnswerState,
  personalDetailsClientAnswers,
} from "@/lib/client-background/form-client-answer"
import { emptyIdentity } from "@/lib/client-background/types"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const blank = emptyIdentity()

// 1. No self-report → none for every field
check("no self-report → none for all fields", personalDetailsClientAnswers(null, blank), {
  bornInAustralia: { kind: "none" },
  countryOfBirth: { kind: "none" },
  ageOnArrival: { kind: "none" },
  aboriginalTorresStrait: { kind: "none" },
  culturalBackgroundYesNo: { kind: "none" },
  culturalBackground: { kind: "none" },
  languageOtherThanEnglish: { kind: "none" },
  language: { kind: "none" },
  religionYesNo: { kind: "none" },
  religion: { kind: "none" },
})

// 2. Client answered all v5 Ethnicity & religion fields, nothing on file → purple (empty)
const sr = {
  ...emptyBackgroundSelfReportV2(),
  bornInAustralia: "no" as const,
  countryOfBirth: "Greece",
  ageOnArrival: 10,
  aboriginalTorresStrait: "no" as const,
  culturalBackgroundYesNo: "yes" as const,
  culturalBackground: "Greek Australian",
  languageOtherThanEnglish: "yes" as const,
  language: "Greek",
  religionYesNo: "yes" as const,
  religion: "Orthodox",
}
check("client answered, nothing on file → empty (purple)", personalDetailsClientAnswers(sr, blank), {
  bornInAustralia: { kind: "empty", label: "No", apply: "no" },
  countryOfBirth: { kind: "empty", label: "Greece", apply: "Greece" },
  ageOnArrival: { kind: "empty", label: "10", apply: "10" },
  aboriginalTorresStrait: { kind: "empty", label: "No", apply: "no" },
  culturalBackgroundYesNo: { kind: "empty", label: "Yes", apply: "yes" },
  culturalBackground: { kind: "empty", label: "Greek Australian", apply: "Greek Australian" },
  languageOtherThanEnglish: { kind: "empty", label: "Yes", apply: "yes" },
  language: { kind: "empty", label: "Greek", apply: "Greek" },
  religionYesNo: { kind: "empty", label: "Yes", apply: "yes" },
  religion: { kind: "empty", label: "Orthodox", apply: "Orthodox" },
})

// 3. Same as form value → green (same)
const matching = {
  ...blank,
  bornInAustralia: false,
  countryOfBirth: "Greece",
  ageOnArrival: 10,
  aboriginalTorresStrait: "no" as const,
  culturalBackgroundYesNo: true,
  raceEthnicity: "Greek Australian",
  languageOtherThanEnglish: true,
  primaryLanguage: "Greek",
  religionYesNo: true,
  religion: "Orthodox",
}
check("same as form value → same (green)", personalDetailsClientAnswers(sr, matching), {
  bornInAustralia: { kind: "same", label: "No" },
  countryOfBirth: { kind: "same", label: "Greece" },
  ageOnArrival: { kind: "same", label: "10" },
  aboriginalTorresStrait: { kind: "same", label: "No" },
  culturalBackgroundYesNo: { kind: "same", label: "Yes" },
  culturalBackground: { kind: "same", label: "Greek Australian" },
  languageOtherThanEnglish: { kind: "same", label: "Yes" },
  language: { kind: "same", label: "Greek" },
  religionYesNo: { kind: "same", label: "Yes" },
  religion: { kind: "same", label: "Orthodox" },
})

// 4. Different on file → yellow (different)
const different = {
  ...blank,
  bornInAustralia: true,
  countryOfBirth: "Italy",
  ageOnArrival: 20,
  aboriginalTorresStrait: "prefer_not_to_say" as const,
  culturalBackgroundYesNo: false,
  raceEthnicity: "Italian Australian",
  languageOtherThanEnglish: false,
  primaryLanguage: "Italian",
  religionYesNo: false,
  religion: "Catholic",
}
check("different on file → different (yellow)", personalDetailsClientAnswers(sr, different), {
  bornInAustralia: { kind: "different", label: "No", apply: "no" },
  countryOfBirth: { kind: "different", label: "Greece", apply: "Greece" },
  ageOnArrival: { kind: "different", label: "10", apply: "10" },
  aboriginalTorresStrait: { kind: "different", label: "No", apply: "no" },
  culturalBackgroundYesNo: { kind: "different", label: "Yes", apply: "yes" },
  culturalBackground: { kind: "different", label: "Greek Australian", apply: "Greek Australian" },
  languageOtherThanEnglish: { kind: "different", label: "Yes", apply: "yes" },
  language: { kind: "different", label: "Greek", apply: "Greek" },
  religionYesNo: { kind: "different", label: "Yes", apply: "yes" },
  religion: { kind: "different", label: "Orthodox", apply: "Orthodox" },
})

// 5. Client answered Yes to bornInAustralia → countryOfBirth / ageOnArrival not asked (none)
const bornAuSr = {
  ...emptyBackgroundSelfReportV2(),
  bornInAustralia: "yes" as const,
  aboriginalTorresStrait: IN_PERSON_VALUE as "in_person",
  culturalBackgroundYesNo: "no" as const,
  languageOtherThanEnglish: "no" as const,
  religionYesNo: "no" as const,
}
check("born in AU Yes hides follow-up client lines; ATSI in_person → in_person", personalDetailsClientAnswers(bornAuSr, blank), {
  bornInAustralia: { kind: "empty", label: "Yes", apply: "yes" },
  countryOfBirth: { kind: "none" },
  ageOnArrival: { kind: "none" },
  aboriginalTorresStrait: { kind: "in_person" },
  culturalBackgroundYesNo: { kind: "empty", label: "No", apply: "no" },
  culturalBackground: { kind: "none" },
  languageOtherThanEnglish: { kind: "empty", label: "No", apply: "no" },
  language: { kind: "none" },
  religionYesNo: { kind: "empty", label: "No", apply: "no" },
  religion: { kind: "none" },
})

// 6. Blank client answers on all v5 questions → skipped on Yes/No; none on un-triggered follow-ups
const skippedSr = emptyBackgroundSelfReportV2()
check("client skipped → skipped on Yes/No, none on follow-ups", personalDetailsClientAnswers(skippedSr, blank), {
  bornInAustralia: { kind: "skipped" },
  countryOfBirth: { kind: "none" },
  ageOnArrival: { kind: "none" },
  aboriginalTorresStrait: { kind: "skipped" },
  culturalBackgroundYesNo: { kind: "skipped" },
  culturalBackground: { kind: "none" },
  languageOtherThanEnglish: { kind: "skipped" },
  language: { kind: "none" },
  religionYesNo: { kind: "skipped" },
  religion: { kind: "none" },
})

// 7. Helper unit checks (Yes/No, ATSI, text in_person)
check("formYesNoClientAnswerState in_person", formYesNoClientAnswerState({
  hasSelfReport: true,
  clientRaw: IN_PERSON_VALUE,
  formValue: null,
}), { kind: "in_person" })
check("formAtsiClientAnswerState prefer_not_to_say differs from yes", formAtsiClientAnswerState({
  hasSelfReport: true,
  clientRaw: "yes",
  formValue: "prefer_not_to_say",
}), { kind: "different", label: "Yes", apply: "yes" })
check("formTextClientAnswerState in_person", formTextClientAnswerState({
  hasSelfReport: true,
  clientRaw: IN_PERSON_VALUE,
  formText: "",
}), { kind: "in_person" })

// 8. Legacy v4 self-report: removed keys give no line; kept religion text still compares
const v4Report = parseBackgroundSelfReport([
  { elementKey: "sex", responseValue: "Female" },
  { elementKey: "cultural_background", responseValue: "Greek" },
  { elementKey: "language", responseValue: "English" },
  { elementKey: "religion", responseValue: "Orthodox" },
]).report
check("legacy v4 self-report shows only kept religion text and no spurious v5 lines", personalDetailsClientAnswers(v4Report, blank), {
  bornInAustralia: { kind: "none" },
  countryOfBirth: { kind: "none" },
  ageOnArrival: { kind: "none" },
  aboriginalTorresStrait: { kind: "none" },
  culturalBackgroundYesNo: { kind: "none" },
  culturalBackground: { kind: "none" },
  languageOtherThanEnglish: { kind: "none" },
  language: { kind: "none" },
  religionYesNo: { kind: "none" },
  religion: { kind: "empty", label: "Orthodox", apply: "Orthodox" },
})

console.log("form-client-answer.selftest.ts: ok")
