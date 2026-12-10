/**
 * DB-free selftest for AT-10 / AT-11 question numbers.
 */

import assert from "node:assert/strict"

import {
  assignQuestionNumbers,
  type QuestionNumberElement,
} from "@/lib/assessments/question-numbers"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// --- Questionnaire: flat 1, 2, 3…; notes skipped ---
{
  const elements: QuestionNumberElement[] = [
    {
      elementKey: "st_intro",
      elementType: "note",
      displayOrder: 5,
      groupLabel: null,
      parentElementKey: null,
    },
    {
      elementKey: "q1",
      elementType: "radio",
      displayOrder: 10,
      groupLabel: null,
      parentElementKey: null,
    },
    {
      elementKey: "q2",
      elementType: "yes_no",
      displayOrder: 20,
      groupLabel: null,
      parentElementKey: null,
    },
    {
      elementKey: "q3",
      elementType: "radio",
      displayOrder: 30,
      groupLabel: null,
      parentElementKey: null,
    },
  ]
  const numbers = assignQuestionNumbers(elements)
  check("questionnaire skips note", numbers.has("st_intro"), false)
  check("questionnaire q1 short", numbers.get("q1")?.short, "1")
  check("questionnaire q1 full", numbers.get("q1")?.full, "1")
  check("questionnaire q2 short", numbers.get("q2")?.short, "2")
  check("questionnaire q3 short", numbers.get("q3")?.short, "3")
  check("questionnaire no section letter", numbers.get("q1")?.sectionLetter, null)
}

// --- LRAMP-like: lettered sections, subheading, three levels of sub-questions ---
{
  const elements: QuestionNumberElement[] = [
    {
      elementKey: "a1",
      elementType: "radio",
      displayOrder: 10,
      groupLabel: "Presentation",
      subgroupLabel: null,
      parentElementKey: null,
    },
    {
      elementKey: "a2",
      elementType: "radio",
      displayOrder: 20,
      groupLabel: "Presentation",
      subgroupLabel: "Appearance",
      parentElementKey: null,
    },
    {
      elementKey: "a2_1",
      elementType: "radio",
      displayOrder: 21,
      groupLabel: "Presentation",
      parentElementKey: "a2",
    },
    {
      elementKey: "a2_1_1",
      elementType: "yes_no",
      displayOrder: 22,
      groupLabel: "Presentation",
      parentElementKey: "a2_1",
    },
    {
      elementKey: "a2_2",
      elementType: "radio",
      displayOrder: 23,
      groupLabel: "Presentation",
      parentElementKey: "a2",
    },
    {
      elementKey: "b_note",
      elementType: "note",
      displayOrder: 30,
      groupLabel: "Risk",
      parentElementKey: null,
    },
    {
      elementKey: "b1",
      elementType: "radio",
      displayOrder: 40,
      groupLabel: "Risk",
      parentElementKey: null,
    },
    {
      elementKey: "b1_1",
      elementType: "radio",
      displayOrder: 41,
      groupLabel: "Risk",
      parentElementKey: "b1",
    },
  ]
  const numbers = assignQuestionNumbers(elements)
  check("section A top 1 short", numbers.get("a1")?.short, "1")
  check("section A top 1 full", numbers.get("a1")?.full, "A1")
  // Subheading does not restart numbering — a2 is 2
  check("subheading does not restart", numbers.get("a2")?.short, "2")
  check("sub-question 2.1", numbers.get("a2_1")?.short, "2.1")
  check("sub-question 2.1 full", numbers.get("a2_1")?.full, "A2.1")
  check("three-level 2.1.1", numbers.get("a2_1_1")?.short, "2.1.1")
  check("three-level 2.1.1 full", numbers.get("a2_1_1")?.full, "A2.1.1")
  check("sibling sub-question 2.2", numbers.get("a2_2")?.short, "2.2")
  check("section note skipped", numbers.has("b_note"), false)
  check("section B restarts at 1", numbers.get("b1")?.short, "1")
  check("section B full B1", numbers.get("b1")?.full, "B1")
  check("section B sub B1.1", numbers.get("b1_1")?.full, "B1.1")
}

console.log("question-numbers.selftest.ts: ok")
