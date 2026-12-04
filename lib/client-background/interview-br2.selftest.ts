/**
 * Round BR.2 selftests:
 * 1. The 14-section list, 3 parts, surviving answer keys kept.
 * 2. Rows to "Still to ask" grouping, including skipped and in person.
 * 3. "To answer" and "to check" counts, and the pill text.
 * 4. Held taps: not saved before Confirm, and cleared on Discard / section Confirm.
 * 5. The four client states on Yes / No rows.
 */

import assert from "node:assert/strict"

import { emptyBackgroundSelfReportV2 } from "@/lib/background-questionnaire/parse"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import {
  emptyInterviewAnswers,
  INTERVIEW_PARTS,
  INTERVIEW_SECTIONS,
  interviewSectionStatus,
} from "@/lib/client-background/interview-answers"
import {
  applyHeldTapsToAnswers,
  applyHeldTapsToDemographics,
  clearHeldTapsForSection,
  emptyHeldTaps,
  hasAnyHeldTaps,
  heldTapsForSection,
  holdClientChoice,
  holdItemAnswer,
  holdYesNoField,
} from "@/lib/client-background/interview-held-taps"
import {
  buildInterviewSections1To10,
  formatStillToAskItems,
  yesNoRowClientState,
} from "@/lib/client-background/interview-section-rows"
import {
  emptyDemographics,
  emptyMedicationSupervision,
} from "@/lib/client-background/types"
import { sectionProgressClass, statusPillLabel } from "@/lib/section-status"
import { statusColours } from "@/lib/ui/status-colours"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// --- 1. 15 sections, 3 parts, surviving keys kept ---
check("15 interview sections", INTERVIEW_SECTIONS.length, 15)
check(
  "3 parts in order",
  INTERVIEW_PARTS.map((part) => part.label),
  ["From the intake", "Background", "Stressors and history"]
)
check(
  "section numbers, parts and titles",
  INTERVIEW_SECTIONS.map((s) => [s.number, s.part, s.title]),
  [
    [1, "intake", "Contact details"],
    [2, "intake", "Funding"],
    [3, "intake", "Emergency contacts"],
    [4, "intake", "Treating professionals and medical supervision"],
    [5, "background", "Gender and sexuality"],
    [6, "background", "Ethnicity and religion"],
    [7, "background", "Disability"],
    [8, "background", "Education"],
    [9, "background", "Occupation and finance"],
    [10, "background", "Living situation"],
    [11, "background", "Intimate relationships and children"],
    [12, "background", "Primary caregivers and siblings"],
    [15, "history", "Current stressors"],
    [13, "history", "Client history"],
    [14, "history", "Significant other history"],
  ]
)

// Surviving keys kept
const allKeys = new Set(INTERVIEW_SECTIONS.flatMap((s) => s.items.map((item) => item.key)))
for (const key of [
  "s1_name",
  "s1_phone",
  "s2_medicare",
  "s4_emergency",
  "s4_gp",
  "s4_other_professionals",
  "s3_identity",
  "s3_disability",
  "s3_education",
  "s3_occupation",
  "s3_financial",
  "s7_who",
  "s7_housing_type",
  "s8_illness_injury",
  "s9_family_mental" in allKeys ? "s9_family_mental" : "s9_family_emotional_problems",
]) {
  assert.ok(allKeys.has(key), `surviving key kept: ${key}`)
}
console.log("ok — surviving answer keys kept")

// Nothing to record removed from every section (including section 12 in BR.3)
check(
  "no section has nothingToRecord",
  INTERVIEW_SECTIONS.filter((s) => s.nothingToRecord).map((s) => s.number),
  []
)

// --- 2. Rows to "Still to ask" grouping, including skipped and in person ---
const blankContact = {
  firstName: "Tom",
  preferredName: null,
  lastName: "Test",
  dateOfBirth: "1980-05-01",
  email: "tom@example.test",
  phone: "0412345678",
  address: null,
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: true,
}

const srEthnicity = {
  ...emptyBackgroundSelfReportV2(),
  bornInAustralia: "no" as const,
  culturalBackgroundYesNo: "yes" as const,
  culturalBackground: "Greek Australian",
  languageOtherThanEnglish: null, // skipped
  religionYesNo: "in_person" as const, // client chose in person
  disability: "yes" as const,
  hardToAfford: "in_person" as const,
}
const ethDemo = emptyDemographics()
ethDemo.identity.bornInAustralia = false

const built = buildInterviewSections1To10({
  contact: blankContact,
  clientDisplayName: "Tom Test",
  ageLabel: "46",
  claims: [],
  emergencyContactCount: 0,
  medicalContactCount: 0,
  medication: emptyMedicationSupervision(),
  professionals: [],
  demographics: ethDemo,
  relationships: [],
  selfReport: srEthnicity,
  suggestions: backgroundSelfReportToClientBackground(srEthnicity),
  decisions: {},
})

// Section 5 (Gender and sexuality) has no self-report colour in v5
const sec5 = built[5]!
check(
  "section 5 has no client colour (all none)",
  sec5.visibleRows.every((row) => row.client.kind === "none") &&
    sec5.stillToAsk.every((item) => item.note === null),
  true
)

const sec6 = built[6]!
// Born in Australia is recorded ("No", matches client → green), cultural background is purple (stays visible as row!).
// Country of birth (skipped), age on arrival (skipped), ATSI (skipped), language (skipped), religion (in_person) gather into Still to ask!
check(
  "section 6 visible rows keep recorded + purple client answer",
  sec6.visibleRows.map((row) => row.id),
  ["s6_born_in_australia", "s6_cultural_background"]
)
check(
  "section 6 Still to ask gathers unrecorded with skipped / in_person",
  formatStillToAskItems(sec6.stillToAsk),
  "country of birth (client skipped), age on arrival (client skipped), Aboriginal or Torres Strait Islander (client skipped), language (client skipped), religion (client: in person)"
)

// --- 3. "To answer" and "to check" counts + pill text ---
check("section 6 toAnswer counts all not-recorded rows (including purple & Still to ask)", sec6.toAnswer, 6)
check("section 6 toCheck counts unsettled purple/yellow lines", sec6.toCheck, 1)

const sec6Status = interviewSectionStatus(
  INTERVIEW_SECTIONS[5]!,
  emptyInterviewAnswers(),
  [],
  { twoRuleCounts: { toAnswer: sec6.toAnswer, toCheck: sec6.toCheck } }
)
check("pill shows both counts", statusPillLabel(sec6Status), "6 to answer · 1 to check")
check("chip is amber while counts > 0", sectionProgressClass(sec6Status), statusColours.attention.chip)

const readyStatus = interviewSectionStatus(
  INTERVIEW_SECTIONS[0]!,
  emptyInterviewAnswers(),
  [],
  { twoRuleCounts: { toAnswer: 0, toCheck: 0 } }
)
check("pill reads Ready to confirm when both are 0", statusPillLabel(readyStatus), "Ready to confirm")

const confirmedClean = interviewSectionStatus(
  INTERVIEW_SECTIONS[0]!,
  {
    version: 1,
    items: {},
    sections: { "1": { confirmed: true, confirmedAt: "2026-12-04T00:00:00.000Z" } },
    clientDecisions: {},
  },
  [],
  { twoRuleCounts: { toAnswer: 0, toCheck: 0 }, warningCount: 0 }
)
check("confirmed section with 0 warnings reads Confirmed", statusPillLabel(confirmedClean), "Confirmed")
check("confirmed section chip is green", sectionProgressClass(confirmedClean), statusColours.done.chip)

const confirmedWarn = interviewSectionStatus(
  INTERVIEW_SECTIONS[5]!,
  {
    version: 1,
    items: {},
    sections: { "6": { confirmed: true, confirmedAt: "2026-12-04T00:00:00.000Z" } },
    clientDecisions: {},
  },
  [],
  { twoRuleCounts: { toAnswer: 2, toCheck: 1 }, warningCount: 3 }
)
check("confirmed section with warnings reads Confirmed · 3 warnings", statusPillLabel(confirmedWarn), "Confirmed · 3 warnings")
check("confirmed with warnings chip stays green", sectionProgressClass(confirmedWarn), statusColours.done.chip)

// --- 4. Held taps: not saved before Confirm, cleared on Discard / section Confirm ---
const savedDemo = emptyDemographics()
const savedAns = emptyInterviewAnswers()
let held = emptyHeldTaps()
check("empty held taps → false", hasAnyHeldTaps(held), false)

held = holdClientChoice(held, "identity.raceEthnicity", "used")
held = holdYesNoField(held, "identity.disability", true, true)
held = holdItemAnswer(held, "s8_illness_injury", "yes")
check("held taps detected", hasAnyHeldTaps(held), true)

// Original saved objects remain completely untouched (nothing saved before Confirm).
check("saved demographics untouched while held", savedDemo.identity.raceEthnicity, "")
check("saved disability untouched while held", savedDemo.identity.disability, null)
check("saved answers untouched while held", savedAns.items.s8_illness_injury, undefined)

// Preview applies held taps on screen.
const previewDemo = applyHeldTapsToDemographics(
  savedDemo,
  held,
  backgroundSelfReportToClientBackground(srEthnicity)
)
const previewAns = applyHeldTapsToAnswers(savedAns, held)
check("preview applies held Use choice", previewDemo.identity.raceEthnicity, "Greek Australian")
check("preview applies held Yes/No choice", previewDemo.identity.disability, true)
check("preview applies held history answer", previewAns.items.s8_illness_injury?.value, "yes")

// Held taps scoped to one section on Confirm
check("held taps for section 6 only has raceEthnicity", heldTapsForSection(held, 6), {
  clientChoices: { "identity.raceEthnicity": "used" },
  yesNoFields: {},
  itemAnswers: {},
  stressors: {},
})

// Clearing section 6 leaves section 7 & 13 held taps intact
held = clearHeldTapsForSection(held, 6)
check("section 6 cleared", heldTapsForSection(held, 6).clientChoices, {})
check("section 7 disability still held", held.yesNoFields["identity.disability"], true)
check("section 13 history still held", held.itemAnswers.s8_illness_injury, "yes")

// Discard clears everything
held = emptyHeldTaps()
check("discard clears all held taps", hasAnyHeldTaps(held), false)

// --- 5. The four client states on Yes / No rows ---
check(
  "Yes/No: no self-report → none",
  yesNoRowClientState({ hasSelfReport: false, clientAnswer: null, recorded: null }),
  { kind: "none" }
)
check(
  "Yes/No: client skipped → skipped (grey)",
  yesNoRowClientState({ hasSelfReport: true, clientAnswer: null, recorded: null }),
  { kind: "skipped" }
)
check(
  "Yes/No: client chose in person → in_person (grey)",
  yesNoRowClientState({ hasSelfReport: true, clientAnswer: "in_person", recorded: null }),
  { kind: "in_person" }
)
check(
  "Yes/No: client answered, nothing on file → empty (purple)",
  yesNoRowClientState({ hasSelfReport: true, clientAnswer: "yes", recorded: null }),
  { kind: "empty", label: "Yes", clientYesNo: true }
)
check(
  "Yes/No: client answered, same on file → same (green)",
  yesNoRowClientState({ hasSelfReport: true, clientAnswer: "yes", recorded: true }),
  { kind: "same", label: "Yes", clientYesNo: true }
)
check(
  "Yes/No: client answered, different on file → different (yellow)",
  yesNoRowClientState({ hasSelfReport: true, clientAnswer: "yes", recorded: false }),
  { kind: "different", label: "Yes", fileLabel: "No", clientYesNo: true }
)
check(
  "Yes/No: different on file but settled in session → same (green)",
  yesNoRowClientState({
    hasSelfReport: true,
    clientAnswer: "yes",
    recorded: false,
    settledByPractitioner: true,
  }),
  { kind: "same", label: "Yes", clientYesNo: true }
)

console.log("interview-br2.selftest.ts: ok")
