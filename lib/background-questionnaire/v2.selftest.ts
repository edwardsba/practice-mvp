/**
 * Round AY.5: BACKGROUND_SR v3 response-row parser.
 */
import assert from "node:assert/strict"

import { IN_PERSON_VALUE, serializeHistoryListEntry, serializePersonListEntry } from "@/lib/assessments/form-lists"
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

const partner = serializePersonListEntry({ firstName: "Alex", fromYear: 2018 })
const child = serializePersonListEntry({ firstName: "Sam", age: 7, livesWith: "yes" })
const prev = serializePersonListEntry({
  firstName: "Jo",
  relationship: "married",
  fromYear: 2005,
  toYear: 2011,
  howEnded: "divorced",
})
const parent = serializePersonListEntry({
  firstName: "Pat",
  age: 72,
  relationship: "mother",
  passedAway: true,
  deathYear: 2012,
})
const sibling = serializePersonListEntry({
  firstName: "Lee",
  age: 40,
  passedAway: true,
  deathYear: 2001,
})
const physical = serializeHistoryListEntry({ what: "Asthma", when: "childhood" })
const mental = serializeHistoryListEntry({ what: "Depression", when: "about age 25" })

const fullRows: BackgroundResponseRow[] = [
  { elementKey: "sex", responseValue: "Female" },
  { elementKey: "gender_differs", responseValue: "yes" },
  { elementKey: "gender_identity", responseValue: "non-binary" },
  { elementKey: "pronouns", responseValue: "they/them" },
  { elementKey: "cultural_background", responseValue: "Vietnamese Australian" },
  { elementKey: "religion", responseValue: "Buddhist" },
  { elementKey: "language", responseValue: "English" },
  { elementKey: "disability", responseValue: "yes" },
  { elementKey: "access_needs", responseValue: "Large print" },
  { elementKey: "education_level", responseValue: "Bachelor degree" },
  { elementKey: "field_of_study", responseValue: "Nursing" },
  { elementKey: "currently_studying", responseValue: "no" },
  { elementKey: "study_interrupted", responseValue: "yes" },
  { elementKey: "work_status", responseValue: "full_time" },
  { elementKey: "job_role", responseValue: "Nurse" },
  { elementKey: "hard_to_afford", responseValue: "food" },
  { elementKey: "hard_to_afford", responseValue: "phoneInternet", responseOrder: 1 },
  { elementKey: "relationship_status", responseValue: "married" },
  { elementKey: "partner", responseValue: partner },
  { elementKey: "bsr_has_past_relationships", responseValue: "yes" },
  { elementKey: "previous_relationships", responseValue: prev },
  { elementKey: "bsr_has_children", responseValue: "yes" },
  { elementKey: "children", responseValue: child },
  { elementKey: "bsr_raised_by", responseValue: "biological_parents" },
  { elementKey: "parents", responseValue: parent },
  {
    elementKey: "bsr_parents_were_together",
    responseValue: "married",
  },
  { elementKey: "bsr_has_siblings", responseValue: "yes" },
  { elementKey: "siblings", responseValue: sibling },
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
  { elementKey: "disability_detail", responseValue: "should stay empty" },
  { elementKey: "employer", responseValue: "City Hospital" },
  { elementKey: "interrupted_detail", responseValue: "Illness" },
  { elementKey: "lives_with_others", responseValue: "2 flatmates" },
]

const cleanFull = [...fullRows]
cleanFull.push({ elementKey: "work_status", responseValue: "king" }) // invalid extra — first wins
cleanFull.push({ elementKey: "hard_to_afford", responseValue: "rent" })
cleanFull.push({ elementKey: "hist_physical_list", responseValue: "{}" })
cleanFull.push({ elementKey: "partner", responseValue: "not-json" })

const parsed = parseBackgroundSelfReport(cleanFull)
check("full set is v2", hasBackgroundSelfReportV2Rows(cleanFull), true)
check("sex", parsed.report.sex, "Female")
check("gender", [parsed.report.genderDiffers, parsed.report.genderIdentity, parsed.report.pronouns], [
  "yes",
  "non-binary",
  "they/them",
])
check("culture", [parsed.report.culturalBackground, parsed.report.religion, parsed.report.language], [
  "Vietnamese Australian",
  "Buddhist",
  "English",
])
check("disability detail always empty in v3", [parsed.report.disability, parsed.report.disabilityDetail, parsed.report.accessNeeds], [
  "yes",
  "",
  "Large print",
])
check("education", [parsed.report.educationLevel, parsed.report.fieldOfStudy], [
  "Bachelor degree",
  "Nursing",
])
check("study interrupted detail empty", [parsed.report.currentlyStudying, parsed.report.studyInterrupted, parsed.report.interruptedDetail], [
  "no",
  "yes",
  "",
])
check("work employer empty", [parsed.report.workStatus, parsed.report.jobRole, parsed.report.employer], [
  "full_time",
  "Nurse",
  "",
])
check("hard_to_afford keeps order of NECESSITY_KEYS", parsed.report.hardToAfford, [
  "food",
  "phoneInternet",
])
check("relationships", [
  parsed.report.relationshipStatus,
  parsed.report.hasPastRelationships,
  parsed.report.hasChildren,
  parsed.report.partner,
  parsed.report.children,
  parsed.report.previousRelationships,
], [
  "married",
  "yes",
  "yes",
  [{ firstName: "Alex", fromYear: 2018 }],
  [{ firstName: "Sam", age: 7, livesWith: "yes" }],
  [
    {
      firstName: "Jo",
      relationship: "married",
      fromYear: 2005,
      toYear: 2011,
      howEnded: "divorced",
    },
  ],
])
check("family of origin", [
  parsed.report.raisedBy,
  parsed.report.parents,
  parsed.report.parentsTogether,
  parsed.report.hasSiblings,
  parsed.report.siblings,
], [
  "biological_parents",
  [
    {
      firstName: "Pat",
      age: 72,
      relationship: "mother",
      passedAway: true,
      deathYear: 2012,
    },
  ],
  "married",
  "yes",
  [
    {
      firstName: "Lee",
      age: 40,
      passedAway: true,
      deathYear: 2001,
    },
  ],
])

const livingParentsTogether = parseBackgroundSelfReport([
  {
    elementKey: "parents",
    responseValue: serializePersonListEntry({
      firstName: "Pat",
      relationship: "mother",
    }),
  },
  { elementKey: "parents_together", responseValue: "defacto" },
])
check(
  "parentsTogether reads parents_together when no death",
  livingParentsTogether.report.parentsTogether,
  "defacto"
)
check("lives_with others detail empty", [parsed.report.livesWith, parsed.report.livesWithOthers], [
  ["partner", "children", "flatmates_friends"],
  "",
])
check("housing", [parsed.report.housingType, parsed.report.housingSecurity], [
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
  ["disability_detail", "employer", "interrupted_detail", "legacy_field", "lives_with_others"].sort()
)
assert.ok(
  parsed.droppedValues.some((d) => d.elementKey === "hard_to_afford" && d.responseValue === "rent"),
  "drops invalid hard_to_afford"
)
assert.ok(
  parsed.droppedValues.some((d) => d.elementKey === "hist_physical_list" && d.reason === "invalid_history_list"),
  "drops blank history JSON"
)
assert.ok(
  parsed.droppedValues.some((d) => d.elementKey === "partner" && d.reason === "invalid_person_list"),
  "drops invalid person JSON"
)
check("work_status keeps first valid row", parsed.report.workStatus, "full_time")

const blankTrauma = parseBackgroundSelfReport([{ elementKey: "hist_trauma", responseValue: "   " }])
check("blank hist_trauma → null and dropped", blankTrauma.report.histTrauma, null)
assert.ok(
  blankTrauma.droppedValues.some((d) => d.elementKey === "hist_trauma" && d.reason === "blank"),
  "blank hist_trauma recorded as dropped"
)

const hardNone = parseBackgroundSelfReport([
  { elementKey: "hard_to_afford", responseValue: "none" },
])
check("hard_to_afford none → empty necessities", hardNone.report.hardToAfford, [])

console.log("v2.selftest.ts: ok")
