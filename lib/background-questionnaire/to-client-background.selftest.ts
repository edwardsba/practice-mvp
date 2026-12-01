import assert from "node:assert/strict"

import { emptyBackgroundSelfReportV2 } from "@/lib/background-questionnaire/parse"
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
  hasPastRelationships: { source: { kind: "blank" } },
  hasChildren: { source: { kind: "blank" } },
})

const skipped = emptyBackgroundSelfReportV2()
skipped.religion = "   "
skipped.disability = null
skipped.pronouns = "they/them"
skipped.genderDiffers = "no"
skipped.housingType = null
skipped.housingSecurity = null
const skippedMapped = backgroundSelfReportToClientBackground(skipped)
assert.deepEqual(skippedMapped.identity, {})
assert.deepEqual(skippedMapped.living, {})

const housing = emptyBackgroundSelfReportV2()
housing.housingType = "Own home"
housing.housingSecurity = "Stable"
const housingMapped = backgroundSelfReportToClientBackground(housing)
assert.equal(housingMapped.living.housingType?.label, "Own home")
assert.equal(housingMapped.living.housingType?.apply, "Own home")
assert.ok(HOUSING_TYPE_OPTIONS.includes(housingMapped.living.housingType?.apply ?? ""))
assert.equal(housingMapped.living.housingStability?.label, "Stable")
assert.equal(housingMapped.living.housingStability?.apply, "Stable")

const concern = emptyBackgroundSelfReportV2()
concern.housingType = "Parent's home"
concern.housingSecurity = "Some concern"
const concernMapped = backgroundSelfReportToClientBackground(concern)
assert.equal(concernMapped.living.housingType?.apply, "Parent's home")
assert.equal(concernMapped.living.housingStability?.apply, "Some concern")

const atRisk = emptyBackgroundSelfReportV2()
atRisk.housingType = "Temporary housing"
atRisk.housingSecurity = "Unstable"
const atRiskMapped = backgroundSelfReportToClientBackground(atRisk)
assert.equal(atRiskMapped.living.housingType?.apply, "Temporary housing")
assert.equal(atRiskMapped.living.housingStability?.apply, "Unstable")

const gender = emptyBackgroundSelfReportV2()
gender.genderDiffers = "yes"
gender.genderIdentity = "non-binary"
gender.pronouns = "ze/hir"
const genderMapped = backgroundSelfReportToClientBackground(gender)
assert.deepEqual(genderMapped.identity.genderIdentity, { label: "non-binary", apply: "non-binary" })
assert.deepEqual(genderMapped.identity.pronouns, { label: "ze/hir", apply: "ze/hir" })

const genderNo = emptyBackgroundSelfReportV2()
genderNo.genderDiffers = "no"
genderNo.genderIdentity = "should not show"
genderNo.pronouns = "should not show"
assert.equal(backgroundSelfReportToClientBackground(genderNo).identity.genderIdentity, undefined)
assert.equal(backgroundSelfReportToClientBackground(genderNo).identity.pronouns, undefined)

const access = emptyBackgroundSelfReportV2()
access.accessNeeds = "Auslan interpreter"
assert.deepEqual(backgroundSelfReportToClientBackground(access).identity.accessibilityNeeds, {
  label: "Auslan interpreter",
  apply: "Auslan interpreter",
})

const employed = emptyBackgroundSelfReportV2()
employed.workStatus = "full_time"
employed.jobRole = "Nurse"
employed.employer = "City Hospital"
employed.recentJob = "Old role"
const employedMapped = backgroundSelfReportToClientBackground(employed)
assert.equal(employedMapped.occupation.workStatus?.apply.workStatus, "full_time")
assert.equal(employedMapped.occupation.workStatus?.label, "Full-time")
assert.deepEqual(employedMapped.occupation.role, { label: "Nurse", apply: "Nurse" })
assert.equal(
  "employer" in employedMapped.occupation,
  false,
  "employer is no longer suggested"
)
assert.equal(employedMapped.occupation.previousJob, undefined)

const unemployed = emptyBackgroundSelfReportV2()
unemployed.workStatus = "unemployed"
unemployed.jobRole = "Should not apply"
unemployed.employer = "Should not apply"
unemployed.recentJob = "Teacher"
const unemployedMapped = backgroundSelfReportToClientBackground(unemployed)
assert.equal(unemployedMapped.occupation.role, undefined)
assert.deepEqual(unemployedMapped.occupation.previousJob, {
  label: "Teacher",
  apply: { role: "Teacher" },
})

const unable = emptyBackgroundSelfReportV2()
unable.workStatus = "unable_to_work"
unable.recentJob = "Driver"
assert.deepEqual(backgroundSelfReportToClientBackground(unable).occupation.previousJob, {
  label: "Driver",
  apply: { role: "Driver" },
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

const whoMapped = emptyBackgroundSelfReportV2()
whoMapped.livesWith = ["partner", "children", "flatmates_friends"]
whoMapped.livesWithOthers = "2 flatmates"
assert.equal(
  backgroundSelfReportToClientBackground(whoMapped).living.whoLivesWithLabel,
  "a partner, children, flatmates or friends (2 flatmates)"
)

const alone = emptyBackgroundSelfReportV2()
alone.livesWith = ["alone"]
assert.equal(backgroundSelfReportToClientBackground(alone).living.whoLivesWithLabel, "I live alone")

// Section 5 relationship fields (AZ.4); sections 8–9 history (AZ.2 / AZ.3). Section 6 still deferred.
const withLists: BackgroundSelfReportV2 = emptyBackgroundSelfReportV2()
withLists.relationshipStatus = "married"
withLists.partner = [{ firstName: "Alex" }]
withLists.hasPastRelationships = "yes"
withLists.previousRelationships = [{ seedTitle: "Your former partner" }]
withLists.hasChildren = "in_person"
withLists.children = [{ firstName: "Sam" }]
withLists.histMental = "yes"
withLists.famSubstance = "no"
withLists.famPhysical = "not_sure"
const listsMapped = backgroundSelfReportToClientBackground(withLists)
assert.deepEqual(listsMapped.relationshipStatus, {
  label: "Married",
  apply: { relationshipStatus: "married", relationshipStatusOther: "" },
})
assert.deepEqual(listsMapped.partnerPeople, [{ firstName: "Alex" }])
assert.deepEqual(listsMapped.pastPartnerPeople, [{ seedTitle: "Your former partner" }])
assert.deepEqual(listsMapped.childPeople, [{ firstName: "Sam" }])
assert.deepEqual(listsMapped.hasPastRelationships, {
  source: { kind: "yes" },
  answer: { label: "Yes", apply: "yes" },
})
assert.deepEqual(listsMapped.hasChildren, { source: { kind: "in_person" } })
assert.equal(listsMapped.history?.emotional_problems?.source.kind, "yes")
assert.equal(listsMapped.history?.emotional_problems?.answer?.apply, "yes")
assert.equal(listsMapped.history?.family_substance_use?.source.kind, "no")
assert.equal(listsMapped.history?.family_illness?.source.kind, "not_sure")
assert.equal(listsMapped.history?.family_illness?.answer, undefined)
assert.equal("medication" in listsMapped, false)
assert.equal("stressors" in listsMapped, false)
assert.equal("numberOfChildren" in listsMapped, false)

// Sexual orientation is never suggested.
const noOrientation = emptyBackgroundSelfReportV2()
noOrientation.sex = "Female"
assert.equal(
  backgroundSelfReportToClientBackground(noOrientation).identity.sexualOrientation,
  undefined
)

console.log("background questionnaire to client background selftest passed")
