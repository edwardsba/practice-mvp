/**
 * DB-free: Background-like Client form numbering (AT-10 / AT-11).
 */

import assert from "node:assert/strict"

import { subgroupCardHasVisibleQuestion } from "@/lib/assessments/form-rules"
import { assignQuestionNumbers } from "@/lib/assessments/question-numbers"
import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import type { QuestionNumberElement } from "@/lib/assessments/question-numbers"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

{
  // Sections A–H; subheadings; a list question numbered (entries are not elements);
  // one level of sub-questions.
  const elements: QuestionNumberElement[] = [
    {
      elementKey: "a1",
      elementType: "yes_no",
      displayOrder: 10,
      groupLabel: "Ethnicity and religion",
      parentElementKey: null,
    },
    {
      elementKey: "a1_detail",
      elementType: "short_text",
      displayOrder: 11,
      groupLabel: "Ethnicity and religion",
      parentElementKey: "a1",
    },
    {
      elementKey: "b1",
      elementType: "yes_no",
      displayOrder: 50,
      groupLabel: "Disability",
      parentElementKey: null,
    },
    {
      elementKey: "c1",
      elementType: "radio",
      displayOrder: 80,
      groupLabel: "Education",
      subgroupLabel: "Current study",
      parentElementKey: null,
    },
    {
      elementKey: "c2",
      elementType: "radio",
      displayOrder: 81,
      groupLabel: "Education",
      subgroupLabel: "Current study",
      parentElementKey: null,
    },
    {
      elementKey: "d1",
      elementType: "radio",
      displayOrder: 120,
      groupLabel: "Occupation and finance",
      parentElementKey: null,
    },
    {
      elementKey: "e1",
      elementType: "radio",
      displayOrder: 170,
      groupLabel: "Relationships",
      parentElementKey: null,
    },
    {
      elementKey: "f1",
      elementType: "radio",
      displayOrder: 210,
      groupLabel: "Living situation",
      parentElementKey: null,
    },
    {
      elementKey: "g_list",
      elementType: "history_list",
      displayOrder: 240,
      groupLabel: "Your history",
      parentElementKey: null,
    },
    {
      elementKey: "g_note",
      elementType: "note",
      displayOrder: 241,
      groupLabel: "Your history",
      parentElementKey: null,
    },
    {
      elementKey: "h1",
      elementType: "radio",
      displayOrder: 270,
      groupLabel: "Family history",
      parentElementKey: null,
    },
  ]

  const numbers = assignQuestionNumbers(elements)
  const sections = practitionerSectionLabels(elements)

  check(
    "sections A–H",
    sections.map((s) => s.letter),
    ["A", "B", "C", "D", "E", "F", "G", "H"]
  )
  check("A1 short", numbers.get("a1")?.short, "1")
  check("A1.1 sub-question", numbers.get("a1_detail")?.short, "1.1")
  check("A1.1 full", numbers.get("a1_detail")?.full, "A1.1")
  check("B restarts at 1", numbers.get("b1")?.short, "1")
  check("C subheading does not restart", numbers.get("c1")?.short, "1")
  check("C second under same subheading", numbers.get("c2")?.short, "2")
  check("list question numbered", numbers.get("g_list")?.short, "1")
  check("list question full G1", numbers.get("g_list")?.full, "G1")
  check("note not numbered", numbers.has("g_note"), false)
  check("H1", numbers.get("h1")?.full, "H1")
}

check(
  "hidden subheading card is not shown",
  subgroupCardHasVisibleQuestion(
    [{ elementKey: "in_medicare_number" }, { elementKey: "in_medicare_irn" }],
    new Set(["in_funding"])
  ),
  false
)
check(
  "subheading card with a visible question is shown",
  subgroupCardHasVisibleQuestion(
    [{ elementKey: "in_medicare_number" }, { elementKey: "in_medicare_irn" }],
    new Set(["in_medicare_number"])
  ),
  true
)

console.log("client-form-numbers.selftest.ts: ok")
