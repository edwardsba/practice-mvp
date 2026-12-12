/**
 * DB-free: AT-10 letters for Practitioner assessments (MSE A–E, LRAMP strip).
 */

import assert from "node:assert/strict"

import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import type { QuestionNumberElement } from "@/lib/assessments/question-numbers"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

{
  const mseLike: QuestionNumberElement[] = [
    {
      elementKey: "mse_appearance",
      elementType: "radio",
      displayOrder: 1,
      groupLabel: "Presentation",
    },
    {
      elementKey: "mse_hallucination",
      elementType: "radio",
      displayOrder: 6,
      groupLabel: "Perceptions",
    },
    {
      elementKey: "mse_homicidality",
      elementType: "radio",
      displayOrder: 8,
      groupLabel: "Thoughts",
    },
    {
      elementKey: "mse_orientation",
      elementType: "radio",
      displayOrder: 11,
      groupLabel: "Cognitions",
    },
    {
      elementKey: "mse_insight",
      elementType: "radio",
      displayOrder: 14,
      groupLabel: "Discernment",
    },
  ]
  const sections = practitionerSectionLabels(mseLike)
  check(
    "MSE letters A–E",
    sections.map((s) => s.letter),
    ["A", "B", "C", "D", "E"]
  )
  check("MSE titles unchanged", sections[0]?.title, "Presentation")
  check("MSE last title", sections[4]?.title, "Discernment")
}

{
  const lrampLike: QuestionNumberElement[] = [
    {
      elementKey: "a1",
      elementType: "radio",
      displayOrder: 1,
      groupLabel: "A. Reason for completing",
    },
    {
      elementKey: "b1",
      elementType: "radio",
      displayOrder: 10,
      groupLabel: "B. Type of assessment conducted",
    },
  ]
  const sections = practitionerSectionLabels(lrampLike)
  check("LRAMP letter A", sections[0]?.letter, "A")
  check(
    "LRAMP title stripped",
    sections[0]?.title,
    "Reason for completing"
  )
  check("LRAMP letter B", sections[1]?.letter, "B")
  check(
    "LRAMP B title stripped",
    sections[1]?.title,
    "Type of assessment conducted"
  )
}

{
  const cleaned: QuestionNumberElement[] = [
    {
      elementKey: "a1",
      elementType: "radio",
      displayOrder: 1,
      groupLabel: "Reason for completing",
    },
    {
      elementKey: "b1",
      elementType: "radio",
      displayOrder: 10,
      groupLabel: "Type of assessment conducted",
    },
  ]
  const sections = practitionerSectionLabels(cleaned)
  check("cleaned LRAMP letter A", sections[0]?.letter, "A")
  check("cleaned LRAMP title", sections[0]?.title, "Reason for completing")
  check("cleaned LRAMP letter B", sections[1]?.letter, "B")
  check(
    "cleaned LRAMP B title",
    sections[1]?.title,
    "Type of assessment conducted"
  )
}

console.log("practitioner-section-letters.selftest.ts: ok")
