/**
 * FM-11 one confirmation process across all 9 interview sections (warn, don't block).
 * Verifies shared warning helper, dialog title, confirmed pill with warnings,
 * and server-side confirm/accept behaviour for every section.
 */

import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  confirmSectionAnswers,
  emptyInterviewAnswers,
  INTERVIEW_SECTIONS,
  interviewSectionStatus,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import { acceptClientChangesAndConfirm } from "@/lib/client-background/interview-client-decisions"
import { prepareAcceptSection5, RELATIONSHIP_STATUS_FIELD_KEY } from "@/lib/client-background/interview-section-5"
import {
  finishAcceptSection8,
  finishAcceptSection9,
  prepareAcceptSection8,
  prepareAcceptSection9,
  section8ConfirmCounts,
  section9ConfirmCounts,
} from "@/lib/client-background/interview-section-8"
import {
  confirmWithWarningsTitle,
  interviewSectionWarnings,
} from "@/lib/client-background/interview-warnings"
import { sectionProgressClass, statusPillLabel } from "@/lib/section-status"
import { emptyDemographics } from "@/lib/client-background/types"
import { statusColours } from "@/lib/ui/status-colours"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

check("dialog title singular", confirmWithWarningsTitle(1), "Confirm with 1 warning?")
check("dialog title plural", confirmWithWarningsTitle(3), "Confirm with 3 warnings?")

const suggestions: ClientBackgroundSuggestions = {
  identity: {
    pronouns: { label: "he/him", apply: "he/him" },
  },
  education: {},
  occupation: {
    financialConcerns: { label: "I'd rather talk about it in person" },
  },
  living: {},
  relationshipStatus: {
    label: "De facto",
    apply: { relationshipStatus: "defacto", relationshipStatusOther: "" },
  },
  hasPastRelationships: { source: { kind: "yes" } },
  hasChildren: { source: { kind: "yes" } },
  partnerPeople: [{ firstName: "Phil" }],
  history: {
    illness_injury: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
    substance_use: { source: { kind: "no" }, answer: { label: "No", apply: "no" } },
    emotional_problems: { source: { kind: "blank" } },
    self_harm: { source: { kind: "in_person" } },
    traumatic_events: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
    family_illness: { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } },
    family_substance_use: { source: { kind: "not_sure" } },
    family_emotional_problems: { source: { kind: "no" }, answer: { label: "No", apply: "no" } },
    family_significant_events: { source: { kind: "in_person" } },
  },
}

const at = "2026-12-02T00:00:00.000Z"

// Every section 1..9 confirms without blocking even when open items exist.
for (const section of INTERVIEW_SECTIONS) {
  const confirmed = confirmSectionAnswers(emptyInterviewAnswers(), section.number, {}, [], at)
  check(`section ${section.number} confirmSectionAnswers succeeds`, confirmed.ok, true)
  if (!confirmed.ok) throw new Error(`section ${section.number} failed`)
  check(`section ${section.number} marked confirmed`, confirmed.answers.sections[String(section.number)]?.confirmed, true)
}

// Section 9: in-person money warning does not block Accept + Confirm
const s9MoneyWarnings = interviewSectionWarnings({
  sectionNumber: 9,
  answers: emptyInterviewAnswers(),
  suggestions,
  demographics: emptyDemographics(),
})
check("section 9 warning lists in-person financial hardship", s9MoneyWarnings, [
  "Financial hardship: client wants to talk in person",
])

const s5GenderAccept = acceptClientChangesAndConfirm({
  answers: emptyInterviewAnswers(),
  demographics: emptyDemographics(),
  suggestions,
  relationships: [],
  sectionNumber: 5,
  confirmFile: {
    clientDisplayName: "Tom",
    preferredName: "",
    dateOfBirth: null,
    ageLabel: "",
    phone: null,
    email: null,
    address: null,
    comms: {
      commsOptOut: false,
      reminderOptOut: false,
      preSessionOptOut: false,
      postSessionOptOut: false,
      adminCommsOptOut: false,
      onlineBookingPermitted: true,
    },
    blocks: [],
    emergencyContacts: [],
    medicalContacts: [],
    claimTypeCodes: [],
  },
  expectedFieldKeys: ["identity.pronouns"],
  at,
})
check("section 5 accept succeeds", s5GenderAccept.ok, true)
if (s5GenderAccept.ok) {
  const s5Status = interviewSectionStatus(
    INTERVIEW_SECTIONS.find((s) => s.number === 5)!,
    s5GenderAccept.answers,
    [],
    { warningCount: s9MoneyWarnings.length }
  )
  check("section 5 pill with 1 warning", statusPillLabel(s5Status), "Confirmed · 1 warning")
  check("section 5 chip stays green", sectionProgressClass(s5Status), statusColours.done.chip)
}

// Section 11 (Intimate): warnings listed and Accept + Confirm succeeds
const s11Warnings = interviewSectionWarnings({
  sectionNumber: 11,
  answers: emptyInterviewAnswers(),
  suggestions,
  recordedStatus: { relationshipStatus: "", relationshipStatusOther: "" },
  blocks: [],
  people: [],
})
check("section 11 warnings match dialog list", s11Warnings, [
  "1 person from the self-report not placed yet",
  "Partner details needed",
  "Past relationships: none recorded",
  "Children: none recorded",
])
const s11Accept = prepareAcceptSection5({
  answers: emptyInterviewAnswers(),
  suggestions,
  recordedStatus: { relationshipStatus: "", relationshipStatusOther: "" },
  blocks: [],
  people: [],
  expectedFieldKeys: [RELATIONSHIP_STATUS_FIELD_KEY],
  at,
})
check("section 11 accept succeeds with warnings", s11Accept.ok, true)

// Section 12 (Caregivers): unanswered questions are warnings, not blockers, and stay unanswered after confirm
const s12Warnings = interviewSectionWarnings({
  sectionNumber: 12,
  answers: emptyInterviewAnswers(),
  suggestions,
})
check("section 12 warnings count", s12Warnings.length, 4)
const s12Confirmed = confirmSectionAnswers(emptyInterviewAnswers(), 12, {}, [], at)
check("section 12 confirms with unanswered questions", s12Confirmed.ok, true)
if (s12Confirmed.ok) {
  check("section 12 leaves unanswered questions empty", s12Confirmed.answers.items.s6_siblings, undefined)
  const s12Status = interviewSectionStatus(
    INTERVIEW_SECTIONS.find((s) => s.number === 12)!,
    s12Confirmed.answers,
    [],
    { warningCount: s12Warnings.length }
  )
  check("section 12 pill shows 4 warnings", statusPillLabel(s12Status), "Confirmed · 4 warnings")
  check("section 12 chip green", sectionProgressClass(s12Status), statusColours.done.chip)
}

// Section 13 (Client history): yellow lines (blank, in_person, different from client, not in self-report) warn and stay yellow
const s8Carryover: InterviewAnswersJson = {
  version: 1,
  items: {
    s8_traumatic_events: { value: "no", confirmed: false },
  },
  sections: {},
  clientDecisions: {},
}
const s13Warnings = interviewSectionWarnings({
  sectionNumber: 13,
  answers: s8Carryover,
  suggestions,
})
check("section 13 warnings include self-harm + different from client", s13Warnings, [
  "Mental health: not answered",
  "Self-harm: client wants to talk in person",
  "Traumatic events: different from the client",
  "Other significant events: not answered",
])
const s8Prep = prepareAcceptSection8({
  answers: s8Carryover,
  suggestions,
  issues: [],
  expectedFieldKeys: ["history.illness_injury", "history.substance_use"],
  at,
})
check("section 13 accept succeeds with yellow warnings", s8Prep.ok, true)
if (s8Prep.ok) {
  const s8Fin = finishAcceptSection8({ answers: s8Prep.answers, created: [], at })
  check("section 13 finish confirms", s8Fin.ok, true)
  if (s8Fin.ok) {
    check("section 13 carried-over mismatch stays unconfirmed", s8Fin.answers.items.s8_traumatic_events, {
      value: "no",
      confirmed: false,
    })
    check("section 13 yellow blank stays empty", s8Fin.answers.items.s8_emotional_problems, undefined)
    const afterCounts = section8ConfirmCounts(s8Fin.answers, suggestions, [])
    check("section 13 yellow count preserved after confirm", afterCounts.unanswered, 4)
  }
}

// Section 14 (Significant other history): yellow lines warn and Accept + Confirm succeeds
const s14Warnings = interviewSectionWarnings({
  sectionNumber: 14,
  answers: emptyInterviewAnswers(),
  suggestions,
})
check("section 14 warnings count", s14Warnings.length, 3)
const s9Prep = prepareAcceptSection9({
  answers: emptyInterviewAnswers(),
  suggestions,
  expectedFieldKeys: ["history.family_illness", "history.family_emotional_problems"],
  at,
})
check("section 14 accept succeeds with yellow warnings", s9Prep.ok, true)
if (s9Prep.ok) {
  const s9Fin = finishAcceptSection9({ answers: s9Prep.answers, at })
  check("section 14 finish confirms", s9Fin.ok, true)
  if (s9Fin.ok) {
    const after9 = section9ConfirmCounts(s9Fin.answers, suggestions)
    check("section 14 yellow warnings stay yellow after confirm", after9.unanswered, 3)
    const s14Status = interviewSectionStatus(
      INTERVIEW_SECTIONS.find((s) => s.number === 14)!,
      s9Fin.answers,
      [],
      { warningCount: after9.unanswered }
    )
    check("section 14 pill shows Confirmed · 3 warnings", statusPillLabel(s14Status), "Confirmed · 3 warnings")
  }
}

console.log("ok — interview-warnings.selftest")
