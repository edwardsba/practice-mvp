/**
 * DB-free selftest for AT-10 / AT-11 question numbers.
 */

import assert from "node:assert/strict"

import { LRAMP_ELEMENTS } from "@/lib/assessments/definitions/lramp"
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

// --- Real LRAMP shape: sections A–F; C1–C15 then C16+ under second subheading; three levels ---
{
  const numbers = assignQuestionNumbers(LRAMP_ELEMENTS)
  check("LRAMP A1", numbers.get("lramp_a1")?.full, "A1")
  check("LRAMP B1", numbers.get("lramp_b1")?.full, "B1")
  check("LRAMP C1", numbers.get("lramp_c01")?.full, "C1")
  check("LRAMP C15", numbers.get("lramp_c15")?.full, "C15")
  check(
    "LRAMP C16 continues after subheading",
    numbers.get("lramp_c16")?.full,
    "C16"
  )
  check("LRAMP C19", numbers.get("lramp_c19")?.full, "C19")
  check("LRAMP D1", numbers.get("lramp_d01")?.full, "D1")
  check("LRAMP E1 letter", numbers.get("lramp_e1")?.sectionLetter, "E")
  check("LRAMP F1 letter", numbers.get("lramp_f1")?.sectionLetter, "F")
  check(
    "LRAMP three-level short",
    numbers.get("lramp_e6_1_notes")?.short,
    "6.1.1"
  )
  check(
    "LRAMP three-level full",
    numbers.get("lramp_e6_1_notes")?.full,
    "E6.1.1"
  )
  check(
    "LRAMP B three-level",
    numbers.get("lramp_b3_referred_to")?.full,
    "B1.2.1"
  )
}

{
  const elements: QuestionNumberElement[] = [
    {
      elementKey: "in_funding",
      elementType: "checkbox",
      displayOrder: 10,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_medicare_number",
      elementType: "short_text",
      displayOrder: 20,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_medicare_irn",
      elementType: "short_text",
      displayOrder: 30,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_medicare_expiry",
      elementType: "short_text",
      displayOrder: 40,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_ndis_number",
      elementType: "short_text",
      displayOrder: 50,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_ndis_managed",
      elementType: "radio",
      displayOrder: 60,
      groupLabel: "Funding",
      parentElementKey: null,
    },
    {
      elementKey: "in_plan_manager",
      elementType: "short_text",
      displayOrder: 70,
      groupLabel: "Funding",
      parentElementKey: "in_ndis_managed",
    },
    {
      elementKey: "in_health_fund",
      elementType: "short_text",
      displayOrder: 80,
      groupLabel: "Funding",
      parentElementKey: null,
    },
  ]
  const visible = new Set([
    "in_funding",
    "in_medicare_number",
    "in_medicare_irn",
    "in_medicare_expiry",
    "in_ndis_number",
    "in_ndis_managed",
    "in_plan_manager",
  ])
  const numbers = assignQuestionNumbers(elements, visible)
  check("visible numbering starts at 1", numbers.get("in_funding")?.short, "1")
  check("visible Medicare starts at 2", numbers.get("in_medicare_number")?.short, "2")
  check("visible Medicare IRN is 3", numbers.get("in_medicare_irn")?.short, "3")
  check("visible Medicare expiry is 4", numbers.get("in_medicare_expiry")?.short, "4")
  check("visible NDIS number is 5", numbers.get("in_ndis_number")?.short, "5")
  check("visible NDIS plan is 6", numbers.get("in_ndis_managed")?.short, "6")
  check("visible plan manager is 6.1", numbers.get("in_plan_manager")?.short, "6.1")
  check("hidden health fund is not numbered", numbers.has("in_health_fund"), false)
}

console.log("question-numbers.selftest.ts: ok")
