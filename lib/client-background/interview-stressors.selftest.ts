/**
 * Round ST.2 + ST.3 selftests:
 * 1. Section order: Current stressors first in "Stressors and history", 15 sections,
 *    stored numbers unchanged (15, 13, 14), screen display numbers 13, 14, 15.
 * 2. Prefill from the latest practitioner-completed result only (13 lines, no notes, blanks stay blank).
 * 3. Client colours from the latest client-completed Stressors result (FM-9a):
 *    none, grey skipped, grey in_person, purple empty, green match, yellow mismatch,
 *    and "Accept N client changes and confirm" for purple lines only.
 * 4. Saving plan: first save creates practitioner-completed result dated the interview;
 *    second save updates only this interview's result; nothing answered creates no result.
 * 5. Held taps for section 15 are isolated and cleared after saving.
 * 6. Lookups by section key, including sectionStatuses and confirmSectionAnswers meta.
 */

import assert from "node:assert/strict"

import { STRESSORS_CATEGORIES } from "@/lib/assessments/definitions/stressors"
import { IN_PERSON_VALUE } from "@/lib/assessments/form-rules"
import {
  confirmSectionAnswers,
  emptyInterviewAnswers,
  findSectionStatus,
  INTERVIEW_PARTS,
  INTERVIEW_SECTIONS,
  interviewSectionById,
  interviewSectionDisplayNumber,
  interviewSectionStatus,
  sanitizeInterviewAnswers,
  sectionsNotConfirmed,
} from "@/lib/client-background/interview-answers"
import {
  clearHeldTapsForSection,
  emptyHeldTaps,
  hasAnyHeldTaps,
  heldTapsForSection,
  holdItemAnswer,
  holdStressorAnswer,
} from "@/lib/client-background/interview-held-taps"
import {
  applyAcceptedClientStressors,
  applyHeldStressors,
  buildInterviewStressorsSectionModel,
  emptyInterviewStressorsState,
  extractClientStressorsAnswers,
  INTERVIEW_STRESSORS_SECTION_ID,
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  interviewDateToAssessmentTimestamp,
  planInterviewStressorsSave,
  prefillInterviewStressors,
} from "@/lib/client-background/interview-stressors"
import { interviewSectionWarnings } from "@/lib/client-background/interview-warnings"
import { statusPillLabel } from "@/lib/section-status"
import { practiceDayOf } from "@/lib/dates/practice-time"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// ---------------------------------------------------------------------------
// 1. Section order: 15 sections, Current stressors first in Stressors and history
// ---------------------------------------------------------------------------

check("15 interview sections total", INTERVIEW_SECTIONS.length, 15)
check(
  "3 parts with Stressors and history third",
  INTERVIEW_PARTS.map((part) => [part.id, part.label]),
  [
    ["intake", "From the intake"],
    ["background", "Background"],
    ["history", "Stressors and history"],
  ]
)

const historyPartSections = INTERVIEW_SECTIONS.filter((s) => s.part === "history")
check(
  "Stressors and history order: Current stressors (15), Client history (13), Significant other history (14)",
  historyPartSections.map((s) => [s.number, s.id, s.title]),
  [
    [15, "current-stressors", "Current stressors"],
    [13, "client-history", "Client history"],
    [14, "significant-other-history", "Significant other history"],
  ]
)

check("display number: Current stressors (stored 15) → 13", interviewSectionDisplayNumber(15), 13)
check("display number: Client history (stored 13) → 14", interviewSectionDisplayNumber(13), 14)
check("display number: Significant other history (stored 14) → 15", interviewSectionDisplayNumber(14), 15)
check("sectionsNotConfirmed includes 15 when fresh", sectionsNotConfirmed(emptyInterviewAnswers()).includes(15), true)

// ---------------------------------------------------------------------------
// 2. Prefill from practitioner result only (13 lines, no notes)
// ---------------------------------------------------------------------------

{
  const none = prefillInterviewStressors(null)
  check(
    "no earlier practitioner result → every category blank",
    STRESSORS_CATEGORIES.every((c) => none.answers[c.key] === null),
    true
  )
  const noneModel = buildInterviewStressorsSectionModel({ state: none, clientAnswers: null })
  check("no earlier result → 13 rows", noneModel.rows.length, 13)
  check("no earlier result → 13 to answer", noneModel.unansweredCount, 13)
  check("no earlier result → 0 to check", noneModel.toCheck, 0)
  check(
    "no client result → all client states none",
    noneModel.rows.every((row) => row.client.kind === "none"),
    true
  )
  check(
    "no earlier result → all recordedValue null (Not recorded)",
    noneModel.rows.every((row) => row.recordedValue === null),
    true
  )

  const prefilled = prefillInterviewStressors({
    st_money: ["yes"],
    st_friends: ["no"],
    st_work_study: ["yes"], // retired key ignored
  })
  check("prefill Yes preserved", prefilled.answers.st_money, "yes")
  check("prefill No preserved", prefilled.answers.st_friends, "no")
  check("prefill blank stays null", prefilled.answers.st_work, null)

  const prefilledModel = buildInterviewStressorsSectionModel({ state: prefilled })
  check("prefilled → 11 to answer", prefilledModel.unansweredCount, 11)
  check("prefilled → hasAnyAnswer true", prefilledModel.hasAnyAnswer, true)
  check(
    "warnings for section 15 list 11 blank categories",
    interviewSectionWarnings({
      sectionNumber: 15,
      answers: emptyInterviewAnswers(),
      suggestions: null,
      stressorsState: prefilled,
    }).length,
    11
  )
}

// ---------------------------------------------------------------------------
// 3. Client colours (FM-9a): none, grey skipped/in_person, purple, green, yellow
//    + Accept N client changes and confirm
// ---------------------------------------------------------------------------

{
  const practitionerState = prefillInterviewStressors({
    st_money: ["yes"], // matches client Yes → green ("same")
    st_friends: ["no"], // differs from client Yes → yellow ("different")
    // st_work blank + client Yes → purple ("empty")
    // st_study blank + client No → purple ("empty")
    // st_police blank + client in_person → grey ("in_person")
    // st_accidents blank + client blank → grey ("skipped")
  })
  const clientAnswers = extractClientStressorsAnswers({
    st_money: ["yes"],
    st_friends: ["yes"],
    st_work: ["yes"],
    st_study: ["no"],
    st_police: [IN_PERSON_VALUE],
  })
  const model = buildInterviewStressorsSectionModel({
    state: practitionerState,
    clientAnswers,
  })
  const byId = Object.fromEntries(model.rows.map((r) => [r.id, r]))

  check("green (same): st_money", byId.st_money!.client.kind, "same")
  check("yellow (different): st_friends", byId.st_friends!.client, {
    kind: "different",
    label: "Yes",
    fileLabel: "No",
    clientYesNo: true,
  })
  check("purple (empty): st_work", byId.st_work!.client, {
    kind: "empty",
    label: "Yes",
    clientYesNo: true,
  })
  check("purple (empty): st_study", byId.st_study!.client, {
    kind: "empty",
    label: "No",
    clientYesNo: false,
  })
  check("grey (in_person): st_police", byId.st_police!.client.kind, "in_person")
  check("grey (skipped): st_accidents", byId.st_accidents!.client.kind, "skipped")

  check("purpleKeys lists only empty client-answered rows", model.purpleKeys, [
    "st_work",
    "st_study",
  ])
  check("toCheck counts purple (2) + yellow (1) = 3", model.toCheck, 3)
  assert.ok(
    model.warnings.includes("Friends: different from the client"),
    "yellow mismatch included in FM-11 warnings"
  )
  assert.equal(
    model.warnings.includes("Work: not answered"),
    false,
    "purple row accepted via Accept button, not counted as blank warning"
  )

  // Accept purple client changes fills st_work + st_study, never overwrites yellow st_friends
  const afterAccept = applyAcceptedClientStressors(
    practitionerState,
    clientAnswers,
    ["st_work", "st_study", "st_friends"]
  )
  check("Accept applies purple st_work=yes", afterAccept.answers.st_work, "yes")
  check("Accept applies purple st_study=no", afterAccept.answers.st_study, "no")
  check("Accept never overwrites yellow st_friends=no", afterAccept.answers.st_friends, "no")
}

// ---------------------------------------------------------------------------
// 4. Saving plans: first save creates, second save updates only interview result,
//    nothing answered creates no result
// ---------------------------------------------------------------------------

{
  const startedAt = new Date("2026-12-04T02:00:00.000Z")
  const assessmentDate = interviewDateToAssessmentTimestamp(startedAt)
  check(
    "interview assessment date matches interview's Sydney date",
    practiceDayOf(assessmentDate),
    "2026-12-04"
  )

  const prefilledFromEarlier = prefillInterviewStressors({
    st_work: ["yes"],
    st_money: ["no"],
  })
  const firstPlan = planInterviewStressorsSave({
    existingInterviewResultId: null,
    state: prefilledFromEarlier,
  })
  check("first save with unchanged prefilled → create", firstPlan.action, "create")
  assert.equal(firstPlan.action, "create")
  check("first save carries shown answers", firstPlan.formAnswers, {
    st_work: ["yes"],
    st_money: ["no"],
  })

  const afterFirstConfirm = confirmSectionAnswers(
    emptyInterviewAnswers(),
    INTERVIEW_STRESSORS_SECTION_NUMBER,
    {},
    [],
    "2026-12-04T02:15:00.000Z",
    { stressorsResultId: "res-interview-new" }
  )
  assert.equal(afterFirstConfirm.ok, true)
  check(
    "sections['15'].stressorsResultId stored",
    afterFirstConfirm.answers.sections["15"]?.stressorsResultId,
    "res-interview-new"
  )
  check(
    "stressorsResultId survives sanitizeInterviewAnswers",
    sanitizeInterviewAnswers(afterFirstConfirm.answers).sections["15"]?.stressorsResultId,
    "res-interview-new"
  )

  const updatedState = applyHeldStressors(prefilledFromEarlier, {
    st_money: "yes",
    st_work: "no",
  })
  const secondPlan = planInterviewStressorsSave({
    existingInterviewResultId:
      afterFirstConfirm.answers.sections["15"]?.stressorsResultId,
    state: updatedState,
  })
  check("second save in same interview → update", secondPlan.action, "update")
  assert.equal(secondPlan.action, "update")
  check("second save targets interview's own result id", secondPlan.existingResultId, "res-interview-new")
  check("second save carries updated answers", secondPlan.formAnswers, {
    st_work: ["no"],
    st_money: ["yes"],
  })

  const emptyPlan = planInterviewStressorsSave({
    existingInterviewResultId: null,
    state: emptyInterviewStressorsState(),
  })
  check("nothing answered + Confirm anyway → none (no result created)", emptyPlan, {
    action: "none",
  })
}

// ---------------------------------------------------------------------------
// 5. Held taps for section 15
// ---------------------------------------------------------------------------

{
  let held = emptyHeldTaps()
  check("empty held taps → hasAnyHeldTaps false", hasAnyHeldTaps(held), false)

  held = holdStressorAnswer(held, "st_money", "yes")
  held = holdItemAnswer(held, "s8_illness_injury", "no")
  check("held stressor tap → hasAnyHeldTaps true", hasAnyHeldTaps(held), true)

  const s15Held = heldTapsForSection(held, INTERVIEW_STRESSORS_SECTION_NUMBER)
  check("heldTapsForSection(15) extracts stressors only", s15Held.stressors, { st_money: "yes" })
  check("heldTapsForSection(15) excludes section 13 items", s15Held.itemAnswers, {})

  const afterClear15 = clearHeldTapsForSection(held, INTERVIEW_STRESSORS_SECTION_NUMBER)
  check("clearHeldTapsForSection(15) clears section 15 stressors", afterClear15.stressors, {})
  check("clearHeldTapsForSection(15) preserves section 13 held taps", afterClear15.itemAnswers, {
    s8_illness_injury: "no",
  })
}

// ---------------------------------------------------------------------------
// 6. Lookups by section key, including sectionStatuses
// ---------------------------------------------------------------------------

{
  const currentStressorsDef = interviewSectionById(INTERVIEW_STRESSORS_SECTION_ID)!
  const clientHistoryDef = interviewSectionById("client-history")!
  const familyHistoryDef = interviewSectionById("significant-other-history")!
  check("lookup by id finds Current stressors (stored 15)", currentStressorsDef.number, 15)
  check("lookup by id finds Client history (stored 13)", clientHistoryDef.number, 13)
  check("lookup by id finds Significant other history (stored 14)", familyHistoryDef.number, 14)

  const answers = emptyInterviewAnswers()
  const statuses = INTERVIEW_SECTIONS.map((section) => {
    if (section.number === 15) {
      return interviewSectionStatus(section, answers, [], {
        twoRuleCounts: { toAnswer: 6, toCheck: 2 },
        warningCount: 6,
        hasAnyAnswer: true,
      })
    }
    return interviewSectionStatus(section, answers)
  })

  check("15 section statuses built", statuses.length, 15)
  const s15Status = findSectionStatus(statuses, "current-stressors")!
  const s13Status = findSectionStatus(statuses, "client-history")!
  const s14Status = findSectionStatus(statuses, "significant-other-history")!

  check("sectionStatuses key lookup: current-stressors has display letter '13'", s15Status.letter, "13")
  check("sectionStatuses key lookup: client-history has display letter '14'", s13Status.letter, "14")
  check("sectionStatuses key lookup: significant-other-history has display letter '15'", s14Status.letter, "15")
  check("section 15 pill text shows '6 to answer · 2 to check'", statusPillLabel(s15Status), "6 to answer · 2 to check")
}

console.log("interview-stressors.selftest.ts: ok")
