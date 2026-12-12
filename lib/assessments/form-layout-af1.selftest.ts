/**
 * Round AF.1 selftests:
 * 1. showSectionProgressBar: false for 0 or 1 section, true for 2+.
 * 2. Stressors definition: st_intro note comes first (displayOrder 5), help_text is null
 *    on all ten st_* Yes / No questions, and results/answers ignore the note element.
 */

import assert from "node:assert/strict"

import { buildAnswerSections } from "@/lib/assessments/answer-rows"
import { BACKGROUND_SR_ELEMENTS } from "@/lib/assessments/definitions/background-sr"
import { LRAMP_ELEMENTS } from "@/lib/assessments/definitions/lramp"
import {
  STRESSORS_CATEGORIES,
  STRESSORS_ELEMENTS,
  STRESSORS_INTRO_KEY,
  STRESSORS_INTRO_TEXT,
} from "@/lib/assessments/definitions/stressors"
import {
  showSectionProgressBar,
  toResponseRows,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { presentSectionLabels } from "@/lib/assessments/section-presentation"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

function checkTrue(name: string, value: boolean) {
  assert.equal(value, true, name)
  console.log(`ok — ${name}`)
}

function makeElement(key: string, groupLabel: string | null): FormElement {
  return {
    elementKey: key,
    elementType: "yes_no",
    questionText: key,
    groupLabel,
    subgroupLabel: null,
    displayOrder: 10,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [
      { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
      { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
    ],
  }
}

// ---------------------------------------------------------------------------
// 1. showSectionProgressBar: false for 0 or 1 section, true for 2+
// ---------------------------------------------------------------------------

check(
  "showSectionProgressBar: ungrouped (0 sections) → false",
  showSectionProgressBar([makeElement("q1", null), makeElement("q2", null)]),
  false
)
check(
  "showSectionProgressBar: 1 section → false",
  showSectionProgressBar([
    makeElement("q1", "Only section"),
    makeElement("q2", "Only section"),
  ]),
  false
)
check(
  "showSectionProgressBar: STRESSORS (1 section) → false",
  showSectionProgressBar(STRESSORS_ELEMENTS),
  false
)
check(
  "showSectionProgressBar: 2 sections → true",
  showSectionProgressBar([
    makeElement("q1", "Section A"),
    makeElement("q2", "Section B"),
  ]),
  true
)
check(
  "showSectionProgressBar: LRAMP (6 sections) → true",
  showSectionProgressBar(LRAMP_ELEMENTS),
  true
)
check(
  "showSectionProgressBar: BACKGROUND_SR (8 sections) → true",
  showSectionProgressBar(BACKGROUND_SR_ELEMENTS),
  true
)
check(
  "presentSectionLabels: 1 label → showProgressBar false",
  presentSectionLabels(["Current stressors"]).showProgressBar,
  false
)
check(
  "presentSectionLabels: 2 labels → showProgressBar true",
  presentSectionLabels(["One", "Two"]).showProgressBar,
  true
)

// ---------------------------------------------------------------------------
// 2. Stressors definition: intro note first, help_text null on all 10 questions
// ---------------------------------------------------------------------------

{
  const first = STRESSORS_ELEMENTS[0]!
  check("first Stressors element is st_intro", first.elementKey, STRESSORS_INTRO_KEY)
  check("st_intro is a note element", first.elementType, "note")
  check("st_intro displayOrder is 5", first.displayOrder, 5)
  check("st_intro text matches spec", first.questionText, STRESSORS_INTRO_TEXT)
  check("st_intro groupLabel is Current stressors", first.groupLabel, "Current stressors")

  for (const cat of STRESSORS_CATEGORIES) {
    const yn = STRESSORS_ELEMENTS.find((el) => el.elementKey === cat.key)!
    assert.equal(yn.helpText, null, `helpText is null on ${cat.key}`)
  }
  console.log("ok — helpText is null on all 10 st_* Yes / No questions")

  check(
    "toResponseRows ignores st_intro note",
    toResponseRows(STRESSORS_ELEMENTS, { st_intro: ["ignored"], st_money: ["yes"] }).map(
      (r) => r.elementKey
    ),
    ["st_money"]
  )
  const sections = buildAnswerSections(STRESSORS_ELEMENTS, {
    st_intro: ["ignored"],
    st_money: ["yes"],
  })
  const answerKeys = sections[0]!.rows
    .filter(
      (r): r is Extract<(typeof sections)[0]["rows"][number], { kind: "answer" }> =>
        r.kind === "answer"
    )
    .map((r) => r.elementKey)
  checkTrue(
    "buildAnswerSections omits st_intro note row",
    !answerKeys.includes("st_intro")
  )
  checkTrue(
    "buildAnswerSections includes answered st_money",
    answerKeys.includes("st_money")
  )
  const money = sections[0]!.rows.find(
    (r) => r.kind === "answer" && r.elementKey === "st_money"
  )
  check("st_money answered", money && money.kind === "answer" ? money.answer : null, {
    kind: "text",
    value: "Yes",
  })
  const caregivers = sections[0]!.rows.find(
    (r) => r.kind === "answer" && r.elementKey === "st_caregivers"
  )
  check(
    "unanswered Stressors category is Not answered",
    caregivers && caregivers.kind === "answer" ? caregivers.answer : null,
    { kind: "not_answered" }
  )
  check("Stressors results have no section letter", sections[0]!.letter, null)
}

console.log("form-layout-af1.selftest.ts: ok")
