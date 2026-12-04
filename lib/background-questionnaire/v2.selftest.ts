/**
 * Round BR.6: BACKGROUND_SR v5 response-row parser (ethnicity Yes/No + follow-ups,
 * disability/access Yes/No + detail, married_before / other_past_relationships,
 * and graceful handling of legacy v4 submissions).
 */
import assert from "node:assert/strict"

import { IN_PERSON_VALUE, serializeHistoryListEntry } from "@/lib/assessments/form-lists"
import {
  emptyBackgroundSelfReportV2,
  hasBackgroundSelfReportV2Rows,
  parseBackgroundSelfReport,
} from "@/lib/background-questionnaire/parse"
import type { BackgroundResponseRow } from "@/lib/background-questionnaire/types"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const emptyParsed = parseBackgroundSelfReport([])
check("empty rows → empty report", emptyParsed.report, emptyBackgroundSelfReportV2())
check("empty rows → no drops", [emptyParsed.droppedUnknownKeys, emptyParsed.droppedValues], [[], []])
check("empty rows are not v2", hasBackgroundSelfReportV2Rows([]), false)

const physical = serializeHistoryListEntry({ what: "Asthma", when: "childhood" })
const mental = serializeHistoryListEntry({ what: "Depression", when: "about age 25" })

const fullV5Rows: BackgroundResponseRow[] = [
  { elementKey: "bsr_born_in_australia", responseValue: "no" },
  { elementKey: "bsr_country_of_birth", responseValue: "Vietnam" },
  { elementKey: "bsr_age_on_arrival", responseValue: "14" },
  { elementKey: "bsr_atsi", responseValue: "no" },
  { elementKey: "bsr_cultural_background_yn", responseValue: "yes" },
  { elementKey: "bsr_cultural_background", responseValue: "Vietnamese Australian" },
  { elementKey: "bsr_language_other", responseValue: "yes" },
  { elementKey: "bsr_language", responseValue: "Vietnamese" },
  { elementKey: "bsr_religion_yn", responseValue: "yes" },
  { elementKey: "religion", responseValue: "Buddhist" },
  { elementKey: "disability", responseValue: "yes" },
  { elementKey: "bsr_disability_detail", responseValue: "Hearing loss" },
  { elementKey: "bsr_access_needs_yn", responseValue: "yes" },
  { elementKey: "access_needs", responseValue: "Large print" },
  { elementKey: "education_level", responseValue: "Bachelor degree" },
  { elementKey: "field_of_study", responseValue: "Nursing" },
  { elementKey: "currently_studying", responseValue: "no" },
  { elementKey: "study_interrupted", responseValue: IN_PERSON_VALUE },
  { elementKey: "work_status", responseValue: "full_time" },
  { elementKey: "job_role", responseValue: "Nurse" },
  { elementKey: "hard_to_afford", responseValue: "yes" },
  { elementKey: "relationship_status", responseValue: "married" },
  { elementKey: "bsr_married_before", responseValue: "no" },
  { elementKey: "bsr_other_past_relationships", responseValue: "yes" },
  { elementKey: "bsr_has_children", responseValue: "yes" },
  { elementKey: "lives_with", responseValue: "partner" },
  { elementKey: "lives_with", responseValue: "children", responseOrder: 1 },
  { elementKey: "lives_with", responseValue: "flatmates_friends", responseOrder: 2 },
  { elementKey: "housing_type", responseValue: "Private rental" },
  { elementKey: "housing_security", responseValue: "Some concern" },
  { elementKey: "hist_physical", responseValue: "yes" },
  { elementKey: "hist_physical_list", responseValue: physical },
  { elementKey: "hist_substance", responseValue: IN_PERSON_VALUE },
  { elementKey: "hist_mental", responseValue: "yes" },
  { elementKey: "hist_mental_list", responseValue: mental },
  { elementKey: "hist_selfharm", responseValue: "no" },
  { elementKey: "bsr_fam_physical", responseValue: "not_sure" },
  { elementKey: "fam_mental", responseValue: "yes" },
  { elementKey: "fam_substance", responseValue: "no" },
  { elementKey: "bsr_fam_other_events", responseValue: "yes" },
  // junk / removed keys
  { elementKey: "legacy_field", responseValue: "drop me" },
  { elementKey: "employer", responseValue: "City Hospital" },
  { elementKey: "interrupted_detail", responseValue: "Illness" },
  { elementKey: "lives_with_others", responseValue: "2 flatmates" },
  { elementKey: "bsr_parents_were_together", responseValue: "married" },
]

const cleanFull = [...fullV5Rows]
cleanFull.push({ elementKey: "work_status", responseValue: "king" }) // invalid extra — first wins
cleanFull.push({ elementKey: "hard_to_afford", responseValue: "rent" }) // second invalid; first wins
cleanFull.push({ elementKey: "hist_physical_list", responseValue: "{}" })

const parsed = parseBackgroundSelfReport(cleanFull)
check("full v5 set is recognised", hasBackgroundSelfReportV2Rows(cleanFull), true)
check("v5 sourceVersion is 5", parsed.report.sourceVersion, 5)
check("ethnicity & religion parsed", [
  parsed.report.bornInAustralia,
  parsed.report.countryOfBirth,
  parsed.report.ageOnArrival,
  parsed.report.aboriginalTorresStrait,
  parsed.report.culturalBackgroundYesNo,
  parsed.report.culturalBackground,
  parsed.report.languageOtherThanEnglish,
  parsed.report.language,
  parsed.report.religionYesNo,
  parsed.report.religion,
], [
  "no",
  "Vietnam",
  14,
  "no",
  "yes",
  "Vietnamese Australian",
  "yes",
  "Vietnamese",
  "yes",
  "Buddhist",
])
check("disability & access needs parsed", [
  parsed.report.disability,
  parsed.report.disabilityDetail,
  parsed.report.accessNeedsYesNo,
  parsed.report.accessNeeds,
], [
  "yes",
  "Hearing loss",
  "yes",
  "Large print",
])
check("education parsed", [
  parsed.report.educationLevel,
  parsed.report.fieldOfStudy,
  parsed.report.currentlyStudying,
  parsed.report.studyInterrupted,
], [
  "Bachelor degree",
  "Nursing",
  "no",
  IN_PERSON_VALUE,
])
check("work & finance parsed", [
  parsed.report.workStatus,
  parsed.report.jobRole,
  parsed.report.hardToAfford,
], [
  "full_time",
  "Nurse",
  "yes",
])
check("relationships parsed", [
  parsed.report.relationshipStatus,
  parsed.report.marriedBefore,
  parsed.report.otherPastRelationships,
  parsed.report.hasChildren,
], [
  "married",
  "no",
  "yes",
  "yes",
])
check("lives_with & housing parsed", [
  parsed.report.livesWith,
  parsed.report.housingType,
  parsed.report.housingSecurity,
], [
  ["partner", "children", "flatmates_friends"],
  "Private rental",
  "Some concern",
])
check("history lists and in_person", [
  parsed.report.histPhysical,
  parsed.report.histPhysicalList,
  parsed.report.histSubstance,
  parsed.report.histMental,
  parsed.report.histMentalList,
  parsed.report.histSelfharm,
  parsed.report.histTrauma,
], [
  "yes",
  [{ what: "Asthma", when: "childhood" }],
  IN_PERSON_VALUE,
  "yes",
  [{ what: "Depression", when: "about age 25" }],
  "no",
  null,
])
check("family history page", [
  parsed.report.famPhysical,
  parsed.report.famSubstance,
  parsed.report.famMental,
  parsed.report.famOtherEvents,
], ["not_sure", "no", "yes", "yes"])

check(
  "drops unknown and removed keys",
  parsed.droppedUnknownKeys.sort(),
  [
    "bsr_parents_were_together",
    "employer",
    "interrupted_detail",
    "legacy_field",
    "lives_with_others",
  ].sort()
)
assert.ok(
  parsed.droppedValues.some(
    (d) => d.elementKey === "hist_physical_list" && d.reason === "invalid_history_list"
  ),
  "drops blank history JSON"
)

// Invalid age on arrival dropped cleanly
const badAge = parseBackgroundSelfReport([
  { elementKey: "bsr_born_in_australia", responseValue: "no" },
  { elementKey: "bsr_age_on_arrival", responseValue: "twelve" },
])
check("invalid age on arrival → null", badAge.report.ageOnArrival, null)
assert.ok(
  badAge.droppedValues.some(
    (d) => d.elementKey === "bsr_age_on_arrival" && d.reason === "invalid_whole_number"
  ),
  "bad age recorded in droppedValues"
)

// Legacy v4 submission: removed keys dropped, sourceVersion = 4, kept keys still read
const legacyV4Rows: BackgroundResponseRow[] = [
  { elementKey: "sex", responseValue: "Female" },
  { elementKey: "gender_differs", responseValue: "yes" },
  { elementKey: "pronouns", responseValue: "they/them" },
  { elementKey: "cultural_background", responseValue: "Greek" },
  { elementKey: "language", responseValue: "English" },
  { elementKey: "religion", responseValue: "Orthodox" },
  { elementKey: "disability", responseValue: "no" },
  { elementKey: "relationship_status", responseValue: "married" },
  { elementKey: "bsr_has_past_relationships", responseValue: "yes" },
  { elementKey: "bsr_has_children", responseValue: "yes" },
  { elementKey: "bsr_raised_by", responseValue: "biological_parents" },
]
check("legacy v4 rows still recognised", hasBackgroundSelfReportV2Rows(legacyV4Rows), true)
const legacyParsed = parseBackgroundSelfReport(legacyV4Rows)
check("legacy v4 detected as sourceVersion 4", legacyParsed.report.sourceVersion, 4)
check("legacy v4 keeps surviving keys", [
  legacyParsed.report.religion,
  legacyParsed.report.disability,
  legacyParsed.report.relationshipStatus,
  legacyParsed.report.hasChildren,
], ["Orthodox", "no", "married", "yes"])
check(
  "legacy v4 drops removed keys cleanly",
  legacyParsed.droppedUnknownKeys.sort(),
  [
    "bsr_has_past_relationships",
    "bsr_raised_by",
    "cultural_background",
    "gender_differs",
    "language",
    "pronouns",
    "sex",
  ]
)

console.log("v2.selftest.ts: ok")
