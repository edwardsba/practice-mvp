/**
 * Round ST.1 selftests:
 * 1. STRESSORS definition: ten categories, st_ keys, help text, show-when, optionality, FM-11 warnings.
 * 2. Summary builder: Yes list and "none" case, comparison table with 1, 2 and 7 results (capped at 6,
 *    newest first), changed-cell bolding, "—" for missing, notes omitted from comparison (shown in answers).
 * 3. Preselect code STRESSORS accepted and listed under Practitioner assessments (AS-7).
 */

import assert from "node:assert/strict"

import { buildAnswerSections } from "@/lib/assessments/answer-rows"
import {
  STRESSORS_ASSESSMENT_CODE,
  STRESSORS_ASSESSMENT_NAME,
  STRESSORS_CATEGORIES,
  STRESSORS_ELEMENT_COUNT,
  STRESSORS_ELEMENTS,
  STRESSORS_GROUP_LABEL,
  STRESSORS_INTRO_KEY,
  STRESSORS_INTRO_TEXT,
} from "@/lib/assessments/definitions/stressors"
import {
  sectionStatuses,
  unansweredOptionalChoiceWarnings,
  validateAnswers,
  visibleElementKeys,
  type FormAnswers,
} from "@/lib/assessments/form-rules"
import {
  canCompleteInSharedForm,
  usesSharedResultsLayout,
} from "@/lib/assessments/practitioner-routes"
import { getResultSummaryBuilder } from "@/lib/assessments/result-summaries"
import {
  buildStartAssessmentList,
  parsePreselectCode,
} from "@/lib/assessments/start-list"
import {
  buildStressorsComparisonTable,
  STRESSORS_COMPARISON_MAX_COLUMNS,
  stressorsResultSummary,
  stressorsSummaryLine,
  stressorsYesItems,
  type StressorsResultSnapshot,
} from "@/lib/assessments/stressors-summary"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

// ---------------------------------------------------------------------------
// 1. Definition: ten categories, keys and show-when
// ---------------------------------------------------------------------------

check("assessment code is STRESSORS", STRESSORS_ASSESSMENT_CODE, "STRESSORS")
check("assessment name is Stressors", STRESSORS_ASSESSMENT_NAME, "Stressors")
check("ten categories", STRESSORS_CATEGORIES.length, 10)
check("twenty-one elements (1 intro note + 10 yes_no + 10 notes)", STRESSORS_ELEMENT_COUNT, 21)
check("first element is st_intro note at displayOrder 5", [
  STRESSORS_ELEMENTS[0]?.elementKey,
  STRESSORS_ELEMENTS[0]?.elementType,
  STRESSORS_ELEMENTS[0]?.displayOrder,
  STRESSORS_ELEMENTS[0]?.questionText,
], [STRESSORS_INTRO_KEY, "note", 5, STRESSORS_INTRO_TEXT])

check(
  "category keys and note keys match spec",
  STRESSORS_CATEGORIES.map((c) => [c.label, c.key, c.noteKey]),
  [
    ["Primary caregivers and siblings", "st_caregivers", "st_caregivers_note"],
    ["Partners and children", "st_partners_children", "st_partners_children_note"],
    ["Friends", "st_friends", "st_friends_note"],
    ["Work and study", "st_work_study", "st_work_study_note"],
    ["Money", "st_money", "st_money_note"],
    ["Legal matters, police or accidents", "st_legal", "st_legal_note"],
    ["Your own health", "st_own_health", "st_own_health_note"],
    ["Health of someone close", "st_others_health", "st_others_health_note"],
    ["Loss of a loved one", "st_loss", "st_loss_note"],
    ["Something else", "st_other", "st_other_note"],
  ]
)

for (const el of STRESSORS_ELEMENTS) {
  assert.ok(el.elementKey.startsWith("st_"), `AS-6 prefix: ${el.elementKey}`)
  assert.equal(el.groupLabel, STRESSORS_GROUP_LABEL, `groupLabel on ${el.elementKey}`)
  assert.equal(el.isRequired, false, `nothing required: ${el.elementKey}`)
}
console.log("ok — all 20 elements prefixed st_, grouped Current stressors, optional")

for (const cat of STRESSORS_CATEGORIES) {
  const yn = STRESSORS_ELEMENTS.find((el) => el.elementKey === cat.key)
  const note = STRESSORS_ELEMENTS.find((el) => el.elementKey === cat.noteKey)
  assert.ok(yn, `yes_no element exists for ${cat.key}`)
  assert.ok(note, `note element exists for ${cat.noteKey}`)
  assert.equal(yn.elementType, "yes_no")
  assert.equal(yn.questionText, cat.label)
  assert.equal(yn.helpText, null)
  assert.deepEqual(
    yn.options.map((o) => o.value),
    ["yes", "no"]
  )
  assert.equal(note.elementType, "short_text")
  assert.equal(note.questionText, "Note (optional)")
  assert.equal(note.parentElementKey, cat.key)
  assert.deepEqual(note.showWhen, { key: cat.key, in: ["yes"] })
}
console.log("ok — every category has yes_no + conditional Note (optional) shown only on Yes")

// Visibility: notes hidden when blank or No, visible only on Yes
{
  const blankVisible = visibleElementKeys(STRESSORS_ELEMENTS, {})
  for (const cat of STRESSORS_CATEGORIES) {
    assert.equal(blankVisible.has(cat.key), true)
    assert.equal(blankVisible.has(cat.noteKey), false)
  }

  const partialAnswers: FormAnswers = {
    st_money: ["yes"],
    st_friends: ["no"],
  }
  const partialVisible = visibleElementKeys(STRESSORS_ELEMENTS, partialAnswers)
  check("note shown when Yes", partialVisible.has("st_money_note"), true)
  check("note hidden when No", partialVisible.has("st_friends_note"), false)
  check("note hidden when blank", partialVisible.has("st_caregivers_note"), false)
}

// Validation + FM-11 warnings + sectionStatuses
{
  check("empty answers valid (nothing required)", validateAnswers(STRESSORS_ELEMENTS, {}), [])
  check(
    "all 10 blank → 10 FM-11 warnings",
    unansweredOptionalChoiceWarnings(STRESSORS_ELEMENTS, {}).length,
    10
  )
  check(
    "empty section status → not_started with 10 left",
    sectionStatuses(STRESSORS_ELEMENTS, {})[0]?.status,
    "not_started"
  )

  const twoAnswered: FormAnswers = { st_money: ["yes"], st_friends: ["no"] }
  check(
    "2 answered → 8 FM-11 warnings",
    unansweredOptionalChoiceWarnings(STRESSORS_ELEMENTS, twoAnswered).length,
    8
  )
  const partialSection = sectionStatuses(STRESSORS_ELEMENTS, twoAnswered)[0]
  check("2 answered → section status left (8)", [partialSection?.status, partialSection?.left], ["left", 8])

  const allAnswered: FormAnswers = Object.fromEntries(
    STRESSORS_CATEGORIES.map((c) => [c.key, ["no"]])
  )
  check(
    "all 10 answered → 0 FM-11 warnings",
    unansweredOptionalChoiceWarnings(STRESSORS_ELEMENTS, allAnswered),
    []
  )
  check(
    "all 10 answered → section status done",
    sectionStatuses(STRESSORS_ELEMENTS, allAnswered)[0]?.status,
    "done"
  )
}

// Shared form & results routing
check(
  "STRESSORS uses shared practitioner form",
  canCompleteInSharedForm({
    assessmentCode: "STRESSORS",
    clientCompletable: false,
    practitionerCompletable: true,
    isActive: true,
    hasActiveElements: true,
  }),
  true
)
check(
  "STRESSORS uses shared results layout",
  usesSharedResultsLayout({
    assessmentCode: "STRESSORS",
    clientCompletable: false,
    practitionerCompletable: true,
  }),
  true
)
check(
  "STRESSORS registered in result-summaries",
  getResultSummaryBuilder("STRESSORS") !== null,
  true
)

// ---------------------------------------------------------------------------
// 2. Summary builder: Yes list, none case, comparison table (1, 2, 7 results)
// ---------------------------------------------------------------------------

{
  check(
    "none case (empty)",
    stressorsSummaryLine({}),
    "No current stressors recorded"
  )
  check(
    "none case (all No)",
    stressorsSummaryLine({ st_money: ["no"], st_friends: ["no"] }),
    "No current stressors recorded"
  )
  check(
    "Yes list in definition order",
    stressorsSummaryLine({
      st_money: ["yes"],
      st_money_note: ["Behind on rent"],
      st_caregivers: ["yes"],
      st_friends: ["no"],
    }),
    "Current stressors: Primary caregivers and siblings, Money"
  )
  check(
    "stressorsYesItems includes trimmed note",
    stressorsYesItems({
      st_money: ["yes"],
      st_money_note: ["  Behind on rent  "],
      st_caregivers: ["yes"],
      st_caregivers_note: ["   "],
    }).map((item) => ({ key: item.key, note: item.note })),
    [
      { key: "st_caregivers", note: null },
      { key: "st_money", note: "Behind on rent" },
    ]
  )
}

// 1 result: 1 column, no cells bold, missing shown as "—"
{
  const answers: FormAnswers = {
    st_work_study: ["yes"],
    st_work_study_note: ["Exam week"],
    st_money: ["no"],
  }
  const summary = stressorsResultSummary(answers, STRESSORS_ELEMENTS, {
    assessmentDate: "2026-12-04",
  })
  check("summary has 1 block with table", summary.length, 1)
  check("summary line", summary[0]!.value, "Current stressors: Work and study")

  const table = summary[0]!.comparisonTable!
  check("table title", table.title, "Compared over time")
  check("1 result → 1 date column", table.dates, ["4 Dec 2026"])
  check("10 category rows", table.rows.length, 10)

  const byKey = Object.fromEntries(table.rows.map((r) => [r.key, r]))
  check("work_study Yes, not bold", byKey.st_work_study!.cells, [
    { value: "Yes", changed: false },
  ])
  check("money No, not bold", byKey.st_money!.cells, [
    { value: "No", changed: false },
  ])
  check("friends missing → —", byKey.st_friends!.cells, [
    { value: "—", changed: false },
  ])

  // Notes do NOT appear in comparison table, DO appear in answer table below
  assert.equal(
    JSON.stringify(table).includes("Exam week"),
    false,
    "notes omitted from comparison table"
  )
  const answerSections = buildAnswerSections(STRESSORS_ELEMENTS, answers)
  const noteRow = answerSections[0]!.rows.find(
    (r) => r.kind === "answer" && r.elementKey === "st_work_study_note"
  )
  assert.ok(noteRow && noteRow.kind === "answer" && noteRow.answer.kind === "text")
  check("note shown in answer table below", noteRow.answer.value, "Exam week")
}

// 2 results: newest first, changed cells bold (Yes ↔ No only), unchanged & "—" not bold
{
  const history: StressorsResultSnapshot[] = [
    // Intentionally pass oldest first to prove newest-first ordering
    {
      assessmentDate: "2026-11-20",
      answers: {
        st_caregivers: ["yes"], // Yes → No (changed!)
        st_partners_children: ["no"], // No → Yes (changed!)
        st_friends: ["yes"], // Yes → Yes (unchanged)
        st_work_study: ["no"], // No → No (unchanged)
        st_money: ["yes"], // Yes → — (missing now, not bold)
        // st_legal: — → Yes (missing before, not bold)
        // st_own_health: — → — (missing both)
      },
    },
    {
      assessmentDate: "2026-12-04",
      answers: {
        st_caregivers: ["no"],
        st_partners_children: ["yes"],
        st_friends: ["yes"],
        st_work_study: ["no"],
        st_legal: ["yes"],
      },
    },
  ]

  const table = buildStressorsComparisonTable(history)
  check("2 results → newest first dates", table.dates, [
    "4 Dec 2026",
    "20 Nov 2026",
  ])

  const byKey = Object.fromEntries(table.rows.map((r) => [r.key, r]))
  check("Yes → No: newest bold, older not bold", byKey.st_caregivers!.cells, [
    { value: "No", changed: true },
    { value: "Yes", changed: false },
  ])
  check(
    "No → Yes: newest bold, older not bold",
    byKey.st_partners_children!.cells,
    [
      { value: "Yes", changed: true },
      { value: "No", changed: false },
    ]
  )
  check("Yes → Yes: neither bold", byKey.st_friends!.cells, [
    { value: "Yes", changed: false },
    { value: "Yes", changed: false },
  ])
  check("No → No: neither bold", byKey.st_work_study!.cells, [
    { value: "No", changed: false },
    { value: "No", changed: false },
  ])
  check("Yes → —: not bold", byKey.st_money!.cells, [
    { value: "—", changed: false },
    { value: "Yes", changed: false },
  ])
  check("— → Yes: not bold", byKey.st_legal!.cells, [
    { value: "Yes", changed: false },
    { value: "—", changed: false },
  ])
  check("— → —: neither bold", byKey.st_own_health!.cells, [
    { value: "—", changed: false },
    { value: "—", changed: false },
  ])
}

// 7 results: capped at 6 columns, newest first
{
  const sevenResults: StressorsResultSnapshot[] = [
    { assessmentDate: "2026-10-01", answers: { st_money: ["yes"] } }, // 7th oldest — dropped
    { assessmentDate: "2026-10-15", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-11-01", answers: { st_money: ["yes"] } },
    { assessmentDate: "2026-11-10", answers: { st_money: ["yes"] } },
    { assessmentDate: "2026-11-20", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-11-28", answers: { st_money: ["no"] } },
    { assessmentDate: "2026-12-04", answers: { st_money: ["yes"] } },
  ]

  const table = buildStressorsComparisonTable(sevenResults)
  check("max columns constant is 6", STRESSORS_COMPARISON_MAX_COLUMNS, 6)
  check("7 results capped at 6 columns, newest first", table.dates, [
    "4 Dec 2026",
    "28 Nov 2026",
    "20 Nov 2026",
    "10 Nov 2026",
    "1 Nov 2026",
    "15 Oct 2026",
  ])

  const moneyRow = table.rows.find((r) => r.key === "st_money")!
  check("changed flags across 6 columns", moneyRow.cells, [
    { value: "Yes", changed: true }, // vs 28 Nov No
    { value: "No", changed: false }, // vs 20 Nov No
    { value: "No", changed: true }, // vs 10 Nov Yes
    { value: "Yes", changed: false }, // vs 1 Nov Yes
    { value: "Yes", changed: true }, // vs 15 Oct No
    { value: "No", changed: false }, // oldest shown column
  ])
}

// ---------------------------------------------------------------------------
// 3. Start assessment list & preselect code STRESSORS (AS-7)
// ---------------------------------------------------------------------------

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
      clientCompletable: false,
      practitionerCompletable: true,
      elementCount: STRESSORS_ELEMENT_COUNT,
      isActive: true,
    },
  ])
  check(
    "STRESSORS listed under Practitioner assessments",
    practitioner.map((r) => r.assessmentCode),
    ["LRAMP", "STRESSORS"]
  )
  check(
    "STRESSORS not in Client assessments",
    client.some((r) => r.assessmentCode === "STRESSORS"),
    false
  )
  check(
    "preselect=STRESSORS accepted",
    parsePreselectCode("STRESSORS", practitioner),
    "STRESSORS"
  )
  check(
    "preselect=stressors accepted case-insensitively",
    parsePreselectCode("stressors", practitioner),
    "STRESSORS"
  )
}

console.log("stressors.selftest.ts: ok")
