/**
 * Round BR.4 selftests:
 * 1. Folded section summary function (still to ask, key values, empty).
 * 2. `#check-…` anchor-to-section map.
 * 3. Record mode: strips all client lines and decisions even when a self-report is present.
 * 4. In-progress interview banner counts match interview section counters.
 */

import assert from "node:assert/strict"

import { emptyBackgroundSelfReportV2 } from "@/lib/background-questionnaire/parse"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import {
  backgroundAnchorToSection,
  buildSections1To10ForMode,
  foldedSectionSummary,
  totalInProgressInterviewCounts,
} from "@/lib/client-background/background-page-model"
import { emptyInterviewAnswers } from "@/lib/client-background/interview-answers"
import {
  emptyClientRelationshipStatus,
  emptyDemographics,
  emptyMedicationSupervision,
} from "@/lib/client-background/types"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const fullContact = {
  firstName: "Tom",
  preferredName: null,
  lastName: "Test",
  dateOfBirth: "1980-05-01",
  email: "tom@example.test",
  phone: "0412345678",
  address: "10 Test St, Sydney NSW 2000",
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: true,
}

const sr = {
  ...emptyBackgroundSelfReportV2(),
  culturalBackgroundYesNo: "yes" as const,
  culturalBackground: "Greek Australian",
  languageOtherThanEnglish: null,
  religionYesNo: "in_person" as const,
  disability: "yes" as const,
  educationLevel: "Bachelor degree",
}

const demo = emptyDemographics()
demo.identity.disability = true
demo.identity.disabilityDetail = "Hearing loss"
demo.identity.accessibilityNeeds = "Written notes"
demo.education.level = "Bachelor degree"
demo.education.fieldOfStudy = "Nursing"
demo.education.currentlyStudying = false
demo.education.disruption = false

const baseInput = {
  contact: fullContact,
  clientDisplayName: "Tom Test",
  ageLabel: "46",
  claims: [
    { claimId: "c1", claimTypeName: "Medicare", claimTypeCode: "MEDICARE", approvals: [] },
    { claimId: "c2", claimTypeName: "NDIS", claimTypeCode: "NDIS", approvals: [] },
    { claimId: "c3", claimTypeName: "WorkCover", claimTypeCode: "WORKCOVER", approvals: [] },
  ],
  emergencyContactCount: 2,
  medicalContactCount: 1,
  medication: { takingMedication: "no" as const, supervisingProfessionalId: null },
  professionals: [],
  demographics: demo,
  relationships: [],
  selfReport: sr,
  suggestions: backgroundSelfReportToClientBackground(sr),
  decisions: {},
}

// --- 1. Record mode strips all client lines even when a self-report is supplied ---
const recordRows = buildSections1To10ForMode("record", baseInput)
const interviewRows = buildSections1To10ForMode("interview", baseInput)

check(
  "interview mode has client line to check in section 6 (cultural background)",
  interviewRows[6]!.toCheck,
  1
)
check("record mode has 0 client lines to check across all sections 1–10",
  Object.values(recordRows).every((s) => s.toCheck === 0),
  true
)
check(
  "record mode produces no client state other than none on any row",
  Object.values(recordRows).every((s) =>
    s.visibleRows.every((row) => row.client.kind === "none" && !row.clientInfoLine)
  ),
  true
)
check(
  "record mode Still to ask has no client skipped / in_person notes",
  Object.values(recordRows).every((s) => s.stillToAsk.every((item) => item.note === null)),
  true
)

// --- 2. Folded section summaries ---
const summaryInput = {
  rows1To10: recordRows,
  claims: baseInput.claims,
  emergencyContactCount: 2,
  medicalContactCount: 1,
  medication: baseInput.medication,
  professionals: [],
  demographics: demo,
  relationshipStatus: { relationshipStatus: "married" as const, relationshipStatusOther: "" },
}

check("section 1 (all recorded) → Recorded", foldedSectionSummary(1, summaryInput), "Recorded")
check(
  "section 2 (claims) → claim names",
  foldedSectionSummary(2, summaryInput),
  "Medicare, NDIS, WorkCover"
)
check(
  "section 3 (2 contacts) → 2 contacts",
  foldedSectionSummary(3, summaryInput),
  "2 contacts"
)
check(
  "section 4 (medication No) → Medication: No",
  foldedSectionSummary(4, summaryInput),
  "Medication: No"
)
check(
  "section 5 (unrecorded sex + orientation) → 2 still to ask",
  foldedSectionSummary(5, summaryInput),
  "2 still to ask"
)
check(
  "section 7 (disability recorded) → detail",
  foldedSectionSummary(7, summaryInput),
  "Hearing loss"
)
check(
  "section 8 (education recorded) → level",
  foldedSectionSummary(8, summaryInput),
  "Bachelor degree"
)
check(
  "section 11 (married) → Married",
  foldedSectionSummary(11, summaryInput),
  "Married"
)

const missingPhoneRows = buildSections1To10ForMode("record", {
  ...baseInput,
  contact: { ...fullContact, phone: null, address: null },
  claims: [],
  emergencyContactCount: 0,
  medication: emptyMedicationSupervision(),
})
check(
  "section 1 with missing phone & address → 2 still to ask",
  foldedSectionSummary(1, { ...summaryInput, rows1To10: missingPhoneRows }),
  "2 still to ask"
)
check(
  "section 2 with no claims → null",
  foldedSectionSummary(2, { ...summaryInput, rows1To10: missingPhoneRows, claims: [] }),
  null
)
check(
  "section 3 with 0 emergency contacts → 1 still to ask",
  foldedSectionSummary(3, {
    ...summaryInput,
    rows1To10: missingPhoneRows,
    emergencyContactCount: 0,
  }),
  "1 still to ask"
)
check(
  "section 4 with unrecorded medication → 1 still to ask",
  foldedSectionSummary(4, {
    ...summaryInput,
    rows1To10: missingPhoneRows,
    medication: emptyMedicationSupervision(),
  }),
  "1 still to ask"
)

// --- 3. Anchor-to-section map ---
check("check-medication → section 4", backgroundAnchorToSection("#check-medication"), 4)
check("check-reason → section 2", backgroundAnchorToSection("check-reason"), 2)
check("check-identity → section 5", backgroundAnchorToSection("#check-identity"), 5)
check("check-ethnicity → section 6", backgroundAnchorToSection("#check-ethnicity"), 6)
check("check-occupation → section 9", backgroundAnchorToSection("#check-occupation"), 9)
check("check-living → section 10", backgroundAnchorToSection("#check-living"), 10)
check("check-relationships → section 11", backgroundAnchorToSection("#check-relationships"), 11)
check("check-relationships-intimate → section 11", backgroundAnchorToSection("#check-relationships-intimate"), 11)
check("check-relationships-caregivers → section 12", backgroundAnchorToSection("#check-relationships-caregivers"), 12)
check("check-history → section 13", backgroundAnchorToSection("#check-history"), 13)
check("check-history-self_harm → section 13", backgroundAnchorToSection("#check-history-self_harm"), 13)
check("check-history-family_mental → section 14", backgroundAnchorToSection("#check-history-family_mental"), 14)
check("check-stressors → stressors", backgroundAnchorToSection("#check-stressors"), "stressors")
check("background-section-6 → section 6", backgroundAnchorToSection("#background-section-6"), 6)
check("unknown hash → null", backgroundAnchorToSection("#nope"), null)

// --- 4. In-progress interview counts ---
const counts = totalInProgressInterviewCounts({
  sections1To10: interviewRows,
  answers: emptyInterviewAnswers(),
  suggestions: baseInput.suggestions,
  relationshipStatus: emptyClientRelationshipStatus(),
  blocks: [],
  people: [],
  issues: [],
  events: [],
})
assert.ok(counts.toAnswer > 0, "in-progress counts include toAnswer")
assert.ok(counts.toCheck >= 1, "in-progress counts include purple cultural background toCheck")
console.log("ok — totalInProgressInterviewCounts aggregates interview counts")

console.log("background-page-model.selftest.ts: ok")
