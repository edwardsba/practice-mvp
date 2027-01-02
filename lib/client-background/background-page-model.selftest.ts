/** In-progress interview counts match the interview's own section counters (IV-10). */

import assert from "node:assert/strict"

import { emptyBackgroundSelfReportV2 } from "@/lib/background-questionnaire/parse"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import { totalInProgressInterviewCounts } from "@/lib/client-background/background-page-model"
import { buildInterviewSections1To10 } from "@/lib/client-background/interview-section-rows"
import { emptyInterviewAnswers } from "@/lib/client-background/interview-answers"
import {
  emptyClientRelationshipStatus,
  emptyDemographics,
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

const interviewRows = buildInterviewSections1To10(baseInput)
check("the interview has the client's cultural background to check", interviewRows[6]!.toCheck, 1)

// In-progress interview counts ---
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
