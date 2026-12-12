/**
 * Round ST.1 + ST.3 selftests:
 * 1. STRESSORS definition: 13 questions in order, all with allowInPerson, no notes, st_intro first.
 * 2. Client-completed detection: access link submitted → "client"; none / unsubmitted → "practitioner".
 * 3. Summary builder & comparison table:
 *    - Yes list and "none" case;
 *    - " · client" column heading;
 *    - "In person" cells;
 *    - "—" for new questions on older results;
 *    - retired questions left out of comparison table (shown in answer table when answered);
 *    - 1, 2 and 7 results (capped at 6, newest first) and changed-cell bolding.
 * 4. Client form intro, shared-client-form gate, sendable gate, preselect code STRESSORS.
 * 5. BACKGROUND_SR v6: the four retired keys are absent from active elements; history mapping
 *    works both with older v4/v5 responses and without them on v6 responses.
 */

import assert from "node:assert/strict"

import { buildAnswerSections } from "@/lib/assessments/answer-rows"
import {
  BACKGROUND_SR_ELEMENTS,
  BACKGROUND_SR_V6_RETIRED_KEYS,
} from "@/lib/assessments/definitions/background-sr"
import {
  STRESSORS_ASSESSMENT_CODE,
  STRESSORS_ASSESSMENT_NAME,
  STRESSORS_CATEGORIES,
  STRESSORS_CLIENT_INTRO,
  STRESSORS_CLIENT_LAYOUT,
  STRESSORS_ELEMENT_COUNT,
  STRESSORS_ELEMENTS,
  STRESSORS_GROUP_LABEL,
  STRESSORS_INTRO_KEY,
  STRESSORS_INTRO_TEXT,
  STRESSORS_RETIRED_KEYS,
} from "@/lib/assessments/definitions/stressors"
import {
  IN_PERSON_VALUE,
  optionsForElement,
  sectionStatuses,
  unansweredOptionalChoiceWarnings,
  validateAnswers,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { clientFormIntro } from "@/lib/assessments/client-form-copy"
import { definitionUsesSharedClientForm } from "@/lib/assessments/needs-shared-client-form"
import {
  canCompleteInSharedForm,
  usesSharedResultsLayout,
} from "@/lib/assessments/practitioner-routes"
import { getResultSummaryBuilder } from "@/lib/assessments/result-summaries"
import { qualifiesAsSendable } from "@/lib/assessments/sendable-assessments"
import {
  buildStartAssessmentList,
  parsePreselectCode,
} from "@/lib/assessments/start-list"
import {
  buildStressorsComparisonTable,
  completedByFromAccessLink,
  STRESSORS_COMPARISON_MAX_COLUMNS,
  stressorsResultSummary,
  stressorsSummaryLine,
  stressorsYesItems,
  type StressorsResultSnapshot,
} from "@/lib/assessments/stressors-summary"
import { parseBackgroundSelfReport } from "@/lib/background-questionnaire/parse"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import { emptyInterviewAnswers } from "@/lib/client-background/interview-answers"
import {
  section8EntryRows,
  section8YnRows,
} from "@/lib/client-background/interview-section-8"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

// ---------------------------------------------------------------------------
// 1. Definition: 13 questions in order, all with in-person, no notes, intro first
// ---------------------------------------------------------------------------

check("assessment code is STRESSORS", STRESSORS_ASSESSMENT_CODE, "STRESSORS")
check("assessment name is Stressors", STRESSORS_ASSESSMENT_NAME, "Stressors")
check("client layout is one_page", STRESSORS_CLIENT_LAYOUT, "one_page")
check("thirteen categories", STRESSORS_CATEGORIES.length, 13)
check("fourteen active elements (1 intro note + 13 yes_no, no notes)", STRESSORS_ELEMENT_COUNT, 14)

check(
  "first element is st_intro note at displayOrder 5",
  [
    STRESSORS_ELEMENTS[0]?.elementKey,
    STRESSORS_ELEMENTS[0]?.elementType,
    STRESSORS_ELEMENTS[0]?.displayOrder,
    STRESSORS_ELEMENTS[0]?.questionText,
  ],
  [
    STRESSORS_INTRO_KEY,
    "note",
    5,
    "Is any of this causing you stress at the moment?",
  ]
)
assert.equal(STRESSORS_INTRO_TEXT, "Is any of this causing you stress at the moment?")

check(
  "13 categories in exact order with display orders 10..130",
  STRESSORS_CATEGORIES.map((c) => [c.displayOrder, c.key, c.label]),
  [
    [10, "st_caregivers", "Primary caregivers and siblings"],
    [20, "st_partners_children", "Partners and children"],
    [30, "st_friends", "Friends"],
    [40, "st_work", "Work"],
    [50, "st_study", "Study"],
    [60, "st_money", "Money"],
    [70, "st_legal_matters", "Legal matters"],
    [80, "st_police", "Police"],
    [90, "st_accidents", "Accidents"],
    [100, "st_own_health", "Your own health"],
    [110, "st_others_health", "Health of someone close"],
    [120, "st_loss", "Loss of a loved one"],
    [130, "st_other", "Something else"],
  ]
)

for (const el of STRESSORS_ELEMENTS) {
  assert.ok(el.elementKey.startsWith("st_"), `AS-6 prefix: ${el.elementKey}`)
  assert.equal(el.groupLabel, STRESSORS_GROUP_LABEL, `groupLabel on ${el.elementKey}`)
  assert.equal(el.isRequired, false, `nothing required: ${el.elementKey}`)
  assert.equal(el.helpText, null, `helpText null on ${el.elementKey}`)
  assert.notEqual(el.elementType, "short_text", `no note inputs: ${el.elementKey}`)
}
for (const cat of STRESSORS_CATEGORIES) {
  const yn = STRESSORS_ELEMENTS.find((el) => el.elementKey === cat.key)!
  assert.equal(yn.elementType, "yes_no")
  assert.equal(yn.questionText, cat.label)
  assert.equal(yn.allowInPerson, true, `allowInPerson true on ${cat.key}`)
  assert.deepEqual(
    optionsForElement(yn).map((o) => o.value),
    ["yes", "no", IN_PERSON_VALUE]
  )
}
console.log("ok — all 13 questions have allowInPerson=true, no notes, intro first")

// Validation + FM-11 warnings + sectionStatuses
{
  check("empty answers valid (nothing required)", validateAnswers(STRESSORS_ELEMENTS, {}), [])
  check(
    "in_person answer valid",
    validateAnswers(STRESSORS_ELEMENTS, { st_money: [IN_PERSON_VALUE] }),
    []
  )
  check(
    "all 13 blank → 13 FM-11 warnings",
    unansweredOptionalChoiceWarnings(STRESSORS_ELEMENTS, {}).length,
    13
  )
  check(
    "empty section status → not_started",
    sectionStatuses(STRESSORS_ELEMENTS, {})[0]?.status,
    "not_started"
  )
  const twoAnswered: FormAnswers = { st_money: ["yes"], st_friends: ["no"] }
  const partialSection = sectionStatuses(STRESSORS_ELEMENTS, twoAnswered)[0]
  check("2 answered → section status left (11)", [partialSection?.status, partialSection?.left], ["left", 11])

  const allAnswered: FormAnswers = Object.fromEntries(
    STRESSORS_CATEGORIES.map((c) => [c.key, ["no"]])
  )
  check(
    "all 13 answered → 0 FM-11 warnings",
    unansweredOptionalChoiceWarnings(STRESSORS_ELEMENTS, allAnswered),
    []
  )
  check(
    "all 13 answered → section status done",
    sectionStatuses(STRESSORS_ELEMENTS, allAnswered)[0]?.status,
    "done"
  )
}

// ---------------------------------------------------------------------------
// 2. Client-completed detection
// ---------------------------------------------------------------------------

check(
  "access link with submittedAt → client",
  completedByFromAccessLink({ submittedAt: new Date("2026-12-04T01:00:00Z") }),
  "client"
)
check(
  "access link with submittedAt null → practitioner",
  completedByFromAccessLink({ submittedAt: null }),
  "practitioner"
)
check("no access link → practitioner", completedByFromAccessLink(null), "practitioner")
check("undefined access link → practitioner", completedByFromAccessLink(undefined), "practitioner")

// ---------------------------------------------------------------------------
// 3. Summary builder & comparison table (client heading, In person, old results, retired keys)
// ---------------------------------------------------------------------------

{
  check("none case (empty)", stressorsSummaryLine({}), "No current stressors recorded")
  check(
    "none case (all No / In person)",
    stressorsSummaryLine({ st_money: ["no"], st_friends: [IN_PERSON_VALUE] }),
    "No current stressors recorded"
  )
  check(
    "Yes list in definition order",
    stressorsSummaryLine({
      st_money: ["yes"],
      st_work: ["yes"],
      st_study: ["yes"],
      st_friends: ["no"],
    }),
    "Current stressors: Work, Study, Money"
  )
  check(
    "stressorsYesItems ignores retired keys",
    stressorsYesItems({ st_work_study: ["yes"], st_work: ["yes"] }).map((i) => i.key),
    ["st_work"]
  )
}

// Comparison table: " · client" heading, "In person" cells, "—" for new questions on old results,
// retired questions left out of comparison table
{
  const history: StressorsResultSnapshot[] = [
    // Older practitioner result (ST.1/ST.2 era with retired st_work_study and st_money_note)
    {
      assessmentDate: "2026-11-20",
      completedBy: "practitioner",
      answers: {
        st_caregivers: ["yes"],
        st_work_study: ["yes"],
        st_money: ["yes"],
        st_money_note: ["Old note"],
        st_legal: ["no"],
      },
    },
    // Newer client-completed result with expanded questions + in_person
    {
      assessmentDate: "2026-12-04",
      completedBy: "client",
      answers: {
        st_caregivers: ["no"], // Yes → No (changed → bold)
        st_work: ["yes"], // — → Yes (new question on old result → not bold)
        st_study: [IN_PERSON_VALUE], // "In person"
        st_money: ["yes"], // Yes → Yes (unchanged → not bold)
        st_police: [IN_PERSON_VALUE],
      },
    },
  ]

  const table = buildStressorsComparisonTable(history)
  check("table title", table.title, "Compared over time")
  check("client-completed heading has ' · client'", table.dates, [
    "4 Dec 2026 · client",
    "20 Nov 2026",
  ])
  check("13 active rows (retired questions omitted)", table.rows.length, 13)
  for (const retiredKey of STRESSORS_RETIRED_KEYS) {
    assert.equal(
      table.rows.some((r) => (r.key as string) === retiredKey),
      false,
      `retired key ${retiredKey} omitted from comparison`
    )
  }

  const byKey = Object.fromEntries(table.rows.map((r) => [r.key, r]))
  check("Yes → No bold on newest", byKey.st_caregivers!.cells, [
    { value: "No", changed: true },
    { value: "Yes", changed: false },
  ])
  check("new question shows — on older result", byKey.st_work!.cells, [
    { value: "Yes", changed: false },
    { value: "—", changed: false },
  ])
  check("In person cell renders as 'In person'", byKey.st_study!.cells, [
    { value: "In person", changed: false },
    { value: "—", changed: false },
  ])
  check("Yes → Yes not bold", byKey.st_money!.cells, [
    { value: "Yes", changed: false },
    { value: "Yes", changed: false },
  ])

  // Retired questions with answers show unnumbered + "(no longer asked)"
  const withRetired: FormElement[] = [
    ...STRESSORS_ELEMENTS,
    {
      elementKey: "st_work_study",
      elementType: "yes_no",
      questionText: "Work and study",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: 45,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      isActive: false,
      options: [
        { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
        { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
      ],
    },
  ]
  const oldAnswerSections = buildAnswerSections(withRetired, history[0]!.answers)
  const retiredRow = oldAnswerSections[0]!.rows.find(
    (r) => r.kind === "answer" && r.elementKey === "st_work_study"
  )
  assert.ok(retiredRow && retiredRow.kind === "answer", "retired answered shows")
  assert.equal(retiredRow.reference, null, "retired answered has no number")
  assert.equal(retiredRow.noLongerAsked, true, "retired marked no longer asked")
  // Unanswered retired keys are omitted
  const withUnansweredRetired = buildAnswerSections(withRetired, {
    st_caregivers: ["yes"],
  })
  assert.equal(
    withUnansweredRetired[0]!.rows.some(
      (r) => r.kind === "answer" && r.elementKey === "st_work_study"
    ),
    false,
    "unanswered retired omitted"
  )
}

// 7 results capped at 6 columns, newest first
{
  const sevenResults: StressorsResultSnapshot[] = [
    { assessmentDate: "2026-10-01", completedBy: "practitioner", answers: { st_money: ["yes"] } },
    { assessmentDate: "2026-10-15", completedBy: "practitioner", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-11-01", completedBy: "client", answers: { st_money: ["yes"] } },
    { assessmentDate: "2026-11-10", completedBy: "practitioner", answers: { st_money: ["yes"] } },
    { assessmentDate: "2026-11-20", completedBy: "practitioner", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-11-28", completedBy: "client", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-12-04", completedBy: "practitioner", answers: { st_money: ["yes"] } },
  ]
  const table = buildStressorsComparisonTable(sevenResults)
  check("max columns is 6", STRESSORS_COMPARISON_MAX_COLUMNS, 6)
  check("7 results capped at 6 columns, newest first with client markers", table.dates, [
    "4 Dec 2026",
    "28 Nov 2026 · client",
    "20 Nov 2026",
    "10 Nov 2026",
    "1 Nov 2026 · client",
    "15 Oct 2026",
  ])
}

// Summary builder registration
check(
  "STRESSORS registered in result-summaries",
  getResultSummaryBuilder("STRESSORS") !== null,
  true
)
{
  const summary = stressorsResultSummary({ st_work: ["yes"] }, STRESSORS_ELEMENTS, {
    assessmentDate: "2026-12-04",
    completedBy: "client",
  })
  check("summary line", summary[0]!.value, "Current stressors: Work")
  check("summary single client column heading", summary[0]!.comparisonTable!.dates, [
    "4 Dec 2026 · client",
  ])
}

// ---------------------------------------------------------------------------
// 4. Client form intro, shared gates, sendable list, preselect STRESSORS
// ---------------------------------------------------------------------------

check(
  "clientFormIntro uses STRESSORS definition intro",
  clientFormIntro(STRESSORS_CLIENT_INTRO),
  "These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose \"I'd rather talk about it in person\"."
)
check(
  "STRESSORS uses shared client form",
  definitionUsesSharedClientForm(STRESSORS_ELEMENTS),
  true
)
check(
  "STRESSORS qualifies as sendable when client_completable = true",
  qualifiesAsSendable({
    assessmentCode: "STRESSORS",
    isActive: true,
    clientCompletable: true,
    hasActiveElements: true,
  }),
  true
)
check(
  "STRESSORS uses shared practitioner form when both client & practitioner completable",
  canCompleteInSharedForm({
    assessmentCode: "STRESSORS",
    clientCompletable: true,
    practitionerCompletable: true,
    isActive: true,
    hasActiveElements: true,
  }),
  true
)
check(
  "STRESSORS uses shared results layout even with clientCompletable=true",
  usesSharedResultsLayout({
    assessmentCode: "STRESSORS",
    clientCompletable: true,
    practitionerCompletable: true,
  }),
  true
)

{
  const { practitioner, client } = buildStartAssessmentList([
    {
      assessmentCode: "LRAMP",
      assessmentName: "LRAMP",
      clientCompletable: false,
      practitionerCompletable: true,
      elementCount: 98,
      isActive: true,
    },
    {
      assessmentCode: "STRESSORS",
      assessmentName: "Stressors",
      clientCompletable: true,
      practitionerCompletable: true,
      elementCount: STRESSORS_ELEMENT_COUNT,
      isActive: true,
    },
  ])
  const allRows = [...practitioner, ...client]
  check("preselect=STRESSORS accepted", parsePreselectCode("STRESSORS", allRows), "STRESSORS")
  check("preselect=stressors accepted case-insensitively", parsePreselectCode("stressors", allRows), "STRESSORS")
}

// ---------------------------------------------------------------------------
// 5. BACKGROUND_SR v6: retired history keys inactive, mapping works with & without them
// ---------------------------------------------------------------------------

{
  const activeKeys = new Set(BACKGROUND_SR_ELEMENTS.map((el) => el.elementKey))
  check("v6 has 38 active elements (42 - 4)", BACKGROUND_SR_ELEMENTS.length, 38)
  for (const retired of BACKGROUND_SR_V6_RETIRED_KEYS) {
    assert.equal(activeKeys.has(retired), false, `v6 omits ${retired}`)
  }
  for (const kept of ["hist_physical", "hist_mental", "hist_substance", "bsr_fam_physical", "fam_substance", "fam_mental", "bsr_fam_other_events"]) {
    assert.equal(activeKeys.has(kept), true, `v6 keeps ${kept}`)
  }

  // New v6 submission (none of the 4 retired keys)
  const v6Parsed = parseBackgroundSelfReport([
    { elementKey: "bsr_born_in_australia", responseValue: "yes" },
    { elementKey: "hist_physical", responseValue: "yes" },
    { elementKey: "hist_mental", responseValue: "no" },
    { elementKey: "hist_substance", responseValue: "no" },
  ])
  check("v6 submission has sourceVersion 6", v6Parsed.report.sourceVersion, 6)
  const v6Suggestions = backgroundSelfReportToClientBackground(v6Parsed.report)
  check("v6 omits self_harm suggestion", v6Suggestions.history?.self_harm, undefined)
  check("v6 omits traumatic_events suggestion", v6Suggestions.history?.traumatic_events, undefined)
  check("v6 keeps illness_injury without entries", v6Suggestions.history?.illness_injury, {
    source: { kind: "yes" },
    answer: { label: "Yes", apply: "yes" },
  })
  const v6YnRows = section8YnRows(emptyInterviewAnswers(), v6Suggestions)
  const v6SelfHarm = v6YnRows.find((r) => r.screeningKey === "self_harm")!
  const v6Trauma = v6YnRows.find((r) => r.screeningKey === "traumatic_events")!
  check("v6 section 13 self_harm has no client colour (not_in_self_report)", v6SelfHarm.model.leftText, "Not in the self-report")
  check("v6 section 13 self_harm isClientChange false", v6SelfHarm.model.isClientChange, false)
  check("v6 section 13 trauma has no client colour (not_in_self_report)", v6Trauma.model.leftText, "Not in the self-report")
  check("v6 section 13 has 0 ✓/✗ entry rows", section8EntryRows(emptyInterviewAnswers(), v6Suggestions, []).length, 0)

  // Older v5 submission with all 4 retired keys still parses and maps identically
  const v5Parsed = parseBackgroundSelfReport([
    { elementKey: "bsr_born_in_australia", responseValue: "yes" },
    { elementKey: "hist_physical", responseValue: "yes" },
    {
      elementKey: "hist_physical_list",
      responseValue: JSON.stringify({ what: "Asthma", when: "2018" }),
      responseOrder: 1,
    },
    { elementKey: "hist_selfharm", responseValue: "no" },
    { elementKey: "hist_trauma", responseValue: "yes" },
  ])
  check("v5 submission keeps sourceVersion 5", v5Parsed.report.sourceVersion, 5)
  check("v5 retired keys not dropped as unknown", v5Parsed.droppedUnknownKeys, [])
  const v5Suggestions = backgroundSelfReportToClientBackground(v5Parsed.report)
  check("v5 self_harm still maps", v5Suggestions.history?.self_harm?.answer?.apply, "no")
  check("v5 trauma still maps", v5Suggestions.history?.traumatic_events?.answer?.apply, "yes")
  check("v5 physical entry still maps", v5Suggestions.history?.illness_injury?.entries?.[0]?.what, "Asthma")
  check("v5 section 13 keeps 1 ✓/✗ entry row", section8EntryRows(emptyInterviewAnswers(), v5Suggestions, []).length, 1)
}

console.log("stressors.selftest.ts: ok")
