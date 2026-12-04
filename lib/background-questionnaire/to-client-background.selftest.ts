import assert from "node:assert/strict"

import {
  emptyBackgroundSelfReportV2,
  parseBackgroundSelfReport,
} from "@/lib/background-questionnaire/parse"
import {
  backgroundSelfReportToClientBackground,
  formatWhoLivesWithClientLabel,
} from "@/lib/background-questionnaire/to-client-background"
import { HOUSING_TYPE_OPTIONS } from "@/lib/client-background/types"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"

function blank() {
  return backgroundSelfReportToClientBackground(emptyBackgroundSelfReportV2())
}

const empty = blank()
assert.deepEqual(empty, {
  identity: {},
  education: {},
  occupation: {},
  living: {},
  history: {
    illness_injury: { source: { kind: "blank" } },
    substance_use: { source: { kind: "blank" } },
    emotional_problems: { source: { kind: "blank" } },
    self_harm: { source: { kind: "blank" } },
    traumatic_events: { source: { kind: "blank" } },
    family_illness: { source: { kind: "blank" } },
    family_substance_use: { source: { kind: "blank" } },
    family_emotional_problems: { source: { kind: "blank" } },
    family_significant_events: { source: { kind: "blank" } },
  },
  marriedBefore: { source: { kind: "blank" } },
  otherPastRelationships: { source: { kind: "blank" } },
  hasChildren: { source: { kind: "blank" } },
})

// Ethnicity & religion v5 mapping
const eth = emptyBackgroundSelfReportV2()
eth.bornInAustralia = "no"
eth.countryOfBirth = "Ireland"
eth.ageOnArrival = 11
eth.aboriginalTorresStrait = "no"
eth.culturalBackgroundYesNo = "yes"
eth.culturalBackground = "Irish Australian"
eth.languageOtherThanEnglish = "yes"
eth.language = "Gaelic"
eth.religionYesNo = "no"
const ethMapped = backgroundSelfReportToClientBackground(eth)
assert.deepEqual(ethMapped.identity.bornInAustralia, { label: "No", apply: false })
assert.deepEqual(ethMapped.identity.countryOfBirth, { label: "Ireland", apply: "Ireland" })
assert.deepEqual(ethMapped.identity.ageOnArrival, { label: "11", apply: 11 })
assert.deepEqual(ethMapped.identity.aboriginalTorresStrait, { label: "No", apply: "no" })
assert.deepEqual(ethMapped.identity.raceEthnicity, {
  label: "Yes — Irish Australian",
  apply: { value: true, detail: "Irish Australian" },
})
assert.deepEqual(ethMapped.identity.primaryLanguage, {
  label: "Yes — Gaelic",
  apply: { value: true, detail: "Gaelic" },
})
assert.deepEqual(ethMapped.identity.religion, {
  label: "No",
  apply: { value: false, detail: "" },
})
assert.equal(ethMapped.identity.sex, undefined)
assert.equal(ethMapped.identity.genderIdentity, undefined)
assert.equal(ethMapped.identity.pronouns, undefined)
assert.equal(ethMapped.identity.sexualOrientation, undefined)

// Disability & access needs v5 mapping
const dis = emptyBackgroundSelfReportV2()
dis.disability = "yes"
dis.disabilityDetail = "Hearing loss"
dis.accessNeedsYesNo = "yes"
dis.accessNeeds = "Auslan interpreter"
const disMapped = backgroundSelfReportToClientBackground(dis)
assert.deepEqual(disMapped.identity.disability, {
  label: "Yes — Hearing loss",
  apply: { value: true, detail: "Hearing loss" },
})
assert.deepEqual(disMapped.identity.accessibilityNeeds, {
  label: "Yes — Auslan interpreter",
  apply: "Auslan interpreter",
})

const accessNo = emptyBackgroundSelfReportV2()
accessNo.accessNeedsYesNo = "no"
assert.deepEqual(backgroundSelfReportToClientBackground(accessNo).identity.accessibilityNeeds, {
  label: "No",
  apply: "None",
})

// Housing
const housing = emptyBackgroundSelfReportV2()
housing.housingType = "Own home"
housing.housingSecurity = "Stable"
const housingMapped = backgroundSelfReportToClientBackground(housing)
assert.equal(housingMapped.living.housingType?.label, "Own home")
assert.equal(housingMapped.living.housingType?.apply, "Own home")
assert.ok(HOUSING_TYPE_OPTIONS.includes(housingMapped.living.housingType?.apply ?? ""))
assert.equal(housingMapped.living.housingStability?.label, "Stable")
assert.equal(housingMapped.living.housingStability?.apply, "Stable")

// Occupation & finance
const employed = emptyBackgroundSelfReportV2()
employed.workStatus = "full_time"
employed.jobRole = "Nurse"
employed.recentJob = "Old role"
const employedMapped = backgroundSelfReportToClientBackground(employed)
assert.equal(employedMapped.occupation.workStatus?.apply.workStatus, "full_time")
assert.equal(employedMapped.occupation.workStatus?.label, "Full-time")
assert.deepEqual(employedMapped.occupation.role, { label: "Nurse", apply: "Nurse" })
assert.equal(employedMapped.occupation.previousJob, undefined)

const unemployed = emptyBackgroundSelfReportV2()
unemployed.workStatus = "unemployed"
unemployed.jobRole = "Should not apply"
unemployed.recentJob = "Teacher"
const unemployedMapped = backgroundSelfReportToClientBackground(unemployed)
assert.equal(unemployedMapped.occupation.role, undefined)
assert.deepEqual(unemployedMapped.occupation.previousJob, {
  label: "Teacher",
  apply: { role: "Teacher" },
})

const hardYes = emptyBackgroundSelfReportV2()
hardYes.hardToAfford = "yes"
assert.deepEqual(backgroundSelfReportToClientBackground(hardYes).occupation.financialConcerns, {
  label: "Yes",
  apply: true,
})

const hardNo = emptyBackgroundSelfReportV2()
hardNo.hardToAfford = "no"
assert.deepEqual(backgroundSelfReportToClientBackground(hardNo).occupation.financialConcerns, {
  label: "No",
  apply: false,
})

const hardInPerson = emptyBackgroundSelfReportV2()
hardInPerson.hardToAfford = "in_person"
assert.deepEqual(backgroundSelfReportToClientBackground(hardInPerson).occupation.financialConcerns, {
  label: "I'd rather talk about it in person",
})
assert.equal(
  "apply" in (backgroundSelfReportToClientBackground(hardInPerson).occupation.financialConcerns ?? {}),
  false,
  "in_person money answer is prompt-only"
)

const who = formatWhoLivesWithClientLabel(
  ["partner", "children", "flatmates_friends"],
  "2 flatmates"
)
assert.equal(who, "a partner, children, flatmates or friends (2 flatmates)")

const alone = emptyBackgroundSelfReportV2()
alone.livesWith = ["alone"]
assert.equal(backgroundSelfReportToClientBackground(alone).living.whoLivesWithLabel, "I live alone")

// Section 11 relationship fields (v5) & history
const withRel: BackgroundSelfReportV2 = emptyBackgroundSelfReportV2()
withRel.relationshipStatus = "married"
withRel.marriedBefore = "yes"
withRel.otherPastRelationships = "no"
withRel.hasChildren = "in_person"
withRel.histMental = "yes"
withRel.famSubstance = "no"
withRel.famPhysical = "not_sure"
const relMapped = backgroundSelfReportToClientBackground(withRel)
assert.deepEqual(relMapped.relationshipStatus, {
  label: "Married",
  apply: { relationshipStatus: "married", relationshipStatusOther: "" },
})
assert.deepEqual(relMapped.marriedBefore, {
  source: { kind: "yes" },
  answer: { label: "Yes", apply: "yes" },
})
assert.deepEqual(relMapped.otherPastRelationships, {
  source: { kind: "no" },
  answer: { label: "No", apply: "no" },
})
assert.deepEqual(relMapped.hasChildren, { source: { kind: "in_person" } })
assert.equal(relMapped.history?.emotional_problems?.source.kind, "yes")
assert.equal(relMapped.history?.family_substance_use?.source.kind, "no")
assert.equal(relMapped.history?.family_illness?.source.kind, "not_sure")

// Legacy v4 report: omits marriedBefore / otherPastRelationships so no spurious warnings
const v4 = parseBackgroundSelfReport([
  { elementKey: "sex", responseValue: "Female" },
  { elementKey: "relationship_status", responseValue: "single" },
  { elementKey: "bsr_has_children", responseValue: "no" },
]).report
const v4Mapped = backgroundSelfReportToClientBackground(v4)
assert.equal(v4Mapped.marriedBefore, undefined)
assert.equal(v4Mapped.otherPastRelationships, undefined)
assert.deepEqual(v4Mapped.hasChildren, {
  source: { kind: "no" },
  answer: { label: "No", apply: "no" },
})

console.log("background questionnaire to client background selftest passed")
