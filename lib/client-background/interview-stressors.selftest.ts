/**
 * Round ST.2 selftests:
 * 1. Section order: Current stressors first in "Stressors and history", 15 sections,
 *    stored numbers unchanged (15, 13, 14), screen display numbers 13, 14, 15.
 * 2. Prefill from the latest result, including blanks and the no-result case.
 * 3. Saving plan:
 *    - first save creates one result with the interview's date and shown answers
 *      (including unchanged prefilled answers);
 *    - second save in the same interview updates that result only;
 *    - earlier result from before this interview is untouched;
 *    - nothing answered + Confirm anyway creates no result.
 * 4. Held taps for section 15 are held, isolated by section, and cleared after saving.
 * 5. Lookups by section key, including sectionStatuses and confirmSectionAnswers meta.
 */

import assert from "node:assert/strict"

import { STRESSORS_CATEGORIES } from "@/lib/assessments/definitions/stressors"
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
  applyHeldStressors,
  buildInterviewStressorsSectionModel,
  emptyInterviewStressorsState,
  INTERVIEW_STRESSORS_SECTION_ID,
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  interviewDateToAssessmentTimestamp,
  planInterviewStressorsSave,
  prefillInterviewStressors,
  sanitizeInterviewStressorsState,
} from "@/lib/client-background/interview-stressors"
import { interviewSectionWarnings } from "@/lib/client-background/interview-warnings"
import { statusPillLabel } from "@/lib/section-status"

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
// 2. Prefill from latest result (with notes, blanks, and no-result case)
// ---------------------------------------------------------------------------

{
  const none = prefillInterviewStressors(null)
  check(
    "no earlier result → every category blank",
    STRESSORS_CATEGORIES.every((c) => none.answers[c.key] === null && none.notes[c.key] === ""),
    true
  )
  const noneModel = buildInterviewStressorsSectionModel({ state: none })
  check("no earlier result → 10 rows", noneModel.rows.length, 10)
  check("no earlier result → 10 to answer", noneModel.unansweredCount, 10)
  check("no earlier result → 0 to check (no client colours)", noneModel.toCheck, 0)
  check(
    "no earlier result → all client states none",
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
    st_money_note: ["  Rent increase  "],
    st_friends: ["no"],
    st_friends_note: ["Ignored because No"],
    // remaining 8 categories blank
  })
  check("prefill Yes preserved", prefilled.answers.st_money, "yes")
  check("prefill Yes note trimmed", prefilled.notes.st_money, "Rent increase")
  check("prefill No preserved", prefilled.answers.st_friends, "no")
  check("prefill No clears note", prefilled.notes.st_friends, "")
  check("prefill blank stays null", prefilled.answers.st_legal, null)

  const prefilledModel = buildInterviewStressorsSectionModel({ state: prefilled })
  check("prefilled → 8 to answer", prefilledModel.unansweredCount, 8)
  check("prefilled → hasAnyAnswer true", prefilledModel.hasAnyAnswer, true)
  const moneyRow = prefilledModel.rows.find((r) => r.id === "st_money")!
  const friendsRow = prefilledModel.rows.find((r) => r.id === "st_friends")!
  const legalRow = prefilledModel.rows.find((r) => r.id === "st_legal")!
  check("money row shows Yes + note", [moneyRow.recordedValue, moneyRow.note], ["Yes", "Rent increase"])
  check("friends row shows No + no note", [friendsRow.recordedValue, friendsRow.note], ["No", null])
  check("legal row shows null (Not recorded)", [legalRow.recordedValue, legalRow.note], [null, null])

  // FM-11 warnings list every blank category
  check(
    "warnings for section 15 list 8 blank categories",
    interviewSectionWarnings({
      sectionNumber: 15,
      answers: emptyInterviewAnswers(),
      suggestions: null,
      stressorsState: prefilled,
    }).length,
    8
  )
}

// ---------------------------------------------------------------------------
// 3. Saving plans: first save creates, second save updates only interview result,
//    earlier result untouched, nothing answered creates no result
// ---------------------------------------------------------------------------

{
  // Interview date conversion uses Sydney local date at noon
  const startedAt = new Date("2026-12-04T02:00:00.000Z") // 1:00 pm AEDT on 4 Dec 2026
  const assessmentDate = interviewDateToAssessmentTimestamp(startedAt)
  check(
    "interview assessment date matches interview's Sydney date",
    assessmentDate.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }),
    "2026-12-04"
  )

  // Unchanged prefilled answers still create a new result (earlier result is untouched)
  const prefilledFromEarlier = prefillInterviewStressors({
    st_work_study: ["yes"],
    st_work_study_note: ["Deadlines"],
    st_money: ["no"],
  })
  const firstPlan = planInterviewStressorsSave({
    existingInterviewResultId: null,
    state: prefilledFromEarlier,
  })
  check("first save with unchanged prefilled → create", firstPlan.action, "create")
  assert.equal(firstPlan.action, "create")
  check("first save carries shown answers & notes", firstPlan.formAnswers, {
    st_work_study: ["yes"],
    st_work_study_note: ["Deadlines"],
    st_money: ["no"],
  })

  // Confirm stores the newly created result id in sections["15"].stressorsResultId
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
  // Survives sanitizeInterviewAnswers round-trip
  check(
    "stressorsResultId survives sanitizeInterviewAnswers",
    sanitizeInterviewAnswers(afterFirstConfirm.answers).sections["15"]?.stressorsResultId,
    "res-interview-new"
  )

  // Second save in the same interview updates ONLY that interview's own result
  const updatedState = applyHeldStressors(prefilledFromEarlier, {
    st_money: "yes",
    st_work_study: "no",
  })
  const secondPlan = planInterviewStressorsSave({
    existingInterviewResultId:
      afterFirstConfirm.answers.sections["15"]?.stressorsResultId,
    state: updatedState,
  })
  check("second save in same interview → update", secondPlan.action, "update")
  assert.equal(secondPlan.action, "update")
  check("second save targets interview's own result id", secondPlan.existingResultId, "res-interview-new")
  check("second save carries updated answers (work_study No drops note)", secondPlan.formAnswers, {
    st_work_study: ["no"],
    st_money: ["yes"],
  })

  // Nothing answered + Confirm anyway → action "none" (no result created)
  const emptyPlan = planInterviewStressorsSave({
    existingInterviewResultId: null,
    state: emptyInterviewStressorsState(),
  })
  check("nothing answered + Confirm anyway → none (no result created)", emptyPlan, {
    action: "none",
  })

  // Sanitize untrusted panel draft
  const sanitized = sanitizeInterviewStressorsState({
    answers: { st_money: "yes", st_friends: "no", st_legal: "invalid", bogus: "yes" },
    notes: { st_money: "  Bills  ", st_friends: "Should drop" },
  })
  check("sanitize panel draft keeps valid Yes + trimmed note", [sanitized.answers.st_money, sanitized.notes.st_money], ["yes", "Bills"])
  check("sanitize panel draft keeps valid No + clears note", [sanitized.answers.st_friends, sanitized.notes.st_friends], ["no", ""])
  check("sanitize panel draft drops invalid answer", sanitized.answers.st_legal, null)
}

// ---------------------------------------------------------------------------
// 4. Held taps for section 15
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

  const s13Held = heldTapsForSection(held, 13)
  check("heldTapsForSection(13) excludes section 15 stressors", s13Held.stressors, {})
  check("heldTapsForSection(13) keeps section 13 item", s13Held.itemAnswers, { s8_illness_injury: "no" })

  const afterClear15 = clearHeldTapsForSection(held, INTERVIEW_STRESSORS_SECTION_NUMBER)
  check("clearHeldTapsForSection(15) clears section 15 stressors", afterClear15.stressors, {})
  check("clearHeldTapsForSection(15) preserves section 13 held taps", afterClear15.itemAnswers, {
    s8_illness_injury: "no",
  })
}

// ---------------------------------------------------------------------------
// 5. Lookups by section key, including sectionStatuses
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
        twoRuleCounts: { toAnswer: 6, toCheck: 0 },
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
  check("section 15 pill text shows '6 to answer'", statusPillLabel(s15Status), "6 to answer")

  // Ready to confirm when all 10 answered (0 blank, not confirmed yet)
  const readyStatus = interviewSectionStatus(currentStressorsDef, answers, [], {
    twoRuleCounts: { toAnswer: 0, toCheck: 0 },
    warningCount: 0,
    hasAnyAnswer: true,
  })
  check("section 15 all answered → Ready to confirm", statusPillLabel(readyStatus), "Ready to confirm")

  // Confirmed with 0 warnings → Confirmed
  const confirmedAnswers = confirmSectionAnswers(answers, 15, {}, [], "2026-12-04T02:15:00.000Z")
  assert.equal(confirmedAnswers.ok, true)
  const confirmedStatus = interviewSectionStatus(currentStressorsDef, confirmedAnswers.answers, [], {
    twoRuleCounts: { toAnswer: 0, toCheck: 0 },
    warningCount: 0,
    hasAnyAnswer: true,
  })
  check("section 15 confirmed with 0 blanks → Confirmed", statusPillLabel(confirmedStatus), "Confirmed")

  // Confirmed with 2 blanks → Confirmed · 2 warnings
  const confirmedWithWarnings = interviewSectionStatus(
    currentStressorsDef,
    confirmedAnswers.answers,
    [],
    {
      twoRuleCounts: { toAnswer: 2, toCheck: 0 },
      warningCount: 2,
      hasAnyAnswer: true,
    }
  )
  check(
    "section 15 confirmed with 2 blanks → Confirmed · 2 warnings",
    statusPillLabel(confirmedWithWarnings),
    "Confirmed · 2 warnings"
  )
}

console.log("interview-stressors.selftest.ts: ok")
