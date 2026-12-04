/**
 * End-to-end (pure): shared-form answers → toResponseRows → BACKGROUND_SR v5 parse →
 * interview sections 6–10 client lines.
 * Mirrors what loadLatestBackgroundSelfReport + interview see after submit-form.
 */

import assert from "node:assert/strict"

import { BACKGROUND_SR_ELEMENTS } from "@/lib/assessments/definitions/background-sr"
import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { prepareClientFormSubmission } from "@/lib/assessments/submit-client-form"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import {
  hasBackgroundSelfReportV2Rows,
  parseBackgroundSelfReport,
} from "@/lib/background-questionnaire/parse"
import {
  clientFieldStates,
  waitingClientFieldsForSection,
} from "@/lib/client-background/interview-client-fields"
import { emptyDemographics } from "@/lib/client-background/types"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

function checkTrue(name: string, value: boolean) {
  assert.equal(value, true, name)
  console.log(`ok — ${name}`)
}

const answers: FormAnswers = {
  bsr_born_in_australia: ["no"],
  bsr_country_of_birth: ["Vietnam"],
  bsr_age_on_arrival: ["14"],
  bsr_atsi: ["no"],
  bsr_cultural_background_yn: ["yes"],
  bsr_cultural_background: ["Vietnamese Australian"],
  bsr_language_other: ["yes"],
  bsr_language: ["Vietnamese"],
  bsr_religion_yn: ["no"],
  disability: ["yes"],
  bsr_disability_detail: ["Hearing loss"],
  bsr_access_needs_yn: ["yes"],
  access_needs: ["Written notes"],
  education_level: ["Bachelor degree"],
  field_of_study: ["Psychology"],
  currently_studying: ["no"],
  study_interrupted: [IN_PERSON_VALUE],
  work_status: ["full_time"],
  job_role: ["Psychologist"],
  hard_to_afford: ["yes"],
  relationship_status: ["married"],
  bsr_married_before: ["no"],
  bsr_other_past_relationships: ["yes"],
  bsr_has_children: ["no"],
  housing_type: ["Own home"],
  housing_security: ["Stable"],
  lives_with: ["partner", "children"],
  hist_substance: [IN_PERSON_VALUE],
  hist_physical: ["no"],
}

const prepared = prepareClientFormSubmission(BACKGROUND_SR_ELEMENTS, answers)
checkTrue("submit prepare ok", prepared.ok)
if (!prepared.ok) {
  throw new Error(`prepare failed: ${JSON.stringify(prepared.errors)}`)
}

checkTrue(
  "rows look like v2 to the loader",
  hasBackgroundSelfReportV2Rows(prepared.rows)
)

const { report, droppedUnknownKeys } = parseBackgroundSelfReport(prepared.rows)
check("no unknown keys from toResponseRows", droppedUnknownKeys, [])
check("bornInAustralia parsed", report.bornInAustralia, "no")
check("countryOfBirth parsed", report.countryOfBirth, "Vietnam")
check("ageOnArrival parsed", report.ageOnArrival, 14)
check("culturalBackground parsed", [report.culturalBackgroundYesNo, report.culturalBackground], [
  "yes",
  "Vietnamese Australian",
])
check("language parsed", [report.languageOtherThanEnglish, report.language], [
  "yes",
  "Vietnamese",
])
check("disability detail parsed", [report.disability, report.disabilityDetail], [
  "yes",
  "Hearing loss",
])
check("work status parsed", report.workStatus, "full_time")
check("housing type parsed", report.housingType, "Own home")
check("housing security parsed", report.housingSecurity, "Stable")
check("marriedBefore / otherPast parsed", [report.marriedBefore, report.otherPastRelationships], [
  "no",
  "yes",
])
check("lives_with parsed", report.livesWith, ["partner", "children"])
check("hard_to_afford parsed", report.hardToAfford, "yes")
check("hist_substance in_person parsed", report.histSubstance, IN_PERSON_VALUE)

const suggestions = backgroundSelfReportToClientBackground(report)
check("section 5 has no sex/gender/pronouns suggestions", [
  suggestions.identity.sex,
  suggestions.identity.genderIdentity,
  suggestions.identity.pronouns,
], [undefined, undefined, undefined])
check("suggestion countryOfBirth", suggestions.identity.countryOfBirth?.apply, "Vietnam")
check("suggestion ageOnArrival", suggestions.identity.ageOnArrival?.apply, 14)
check("suggestion cultural background", suggestions.identity.raceEthnicity?.apply, {
  value: true,
  detail: "Vietnamese Australian",
})
check("suggestion work", suggestions.occupation.workStatus?.apply.workStatus, "full_time")
check("suggestion housing", suggestions.living.housingType?.apply, "Own home")

const states = clientFieldStates(suggestions, emptyDemographics(), {})
const section5Waiting = waitingClientFieldsForSection(states, 5)
const section6Waiting = waitingClientFieldsForSection(states, 6)
const section10Waiting = waitingClientFieldsForSection(states, 10)

check("section 5 has no waiting client fields", section5Waiting, [])
checkTrue(
  "section 6 bornInAustralia waiting",
  section6Waiting.some((s) => s.fieldKey === "identity.bornInAustralia" && s.waiting)
)
checkTrue(
  "section 6 countryOfBirth waiting",
  section6Waiting.some((s) => s.fieldKey === "identity.countryOfBirth" && s.waiting)
)
checkTrue(
  "section 10 housing waiting",
  section10Waiting.some((s) => s.fieldKey === "living.housingType" && s.waiting)
)

console.log("\nclient-form-interview-path.selftest.ts: ok")
