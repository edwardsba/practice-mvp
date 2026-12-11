/**
 * DB-free: Next on a split Client form only checks that page's required questions (AT-20).
 */

import assert from "node:assert/strict"

import { validateAnswersInGroup } from "@/lib/assessments/client-form-shared"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const elements: FormElement[] = [
  {
    elementKey: "page1_q",
    elementType: "yes_no",
    questionText: "Page 1?",
    groupLabel: "Page One",
    subgroupLabel: null,
    displayOrder: 10,
    isRequired: true,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [
      { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
      { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
    ],
  },
  {
    elementKey: "page2_q",
    elementType: "yes_no",
    questionText: "Page 2?",
    groupLabel: "Page Two",
    subgroupLabel: null,
    displayOrder: 20,
    isRequired: true,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [
      { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
      { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
    ],
  },
]

{
  const answers: FormAnswers = {}
  const page1 = validateAnswersInGroup(elements, answers, "Page One")
  check("Next on page 1: only page1 error", page1.length, 1)
  check("Next on page 1: key", page1[0]?.elementKey, "page1_q")

  const page2 = validateAnswersInGroup(elements, answers, "Page Two")
  check("Next on page 2: only page2 error", page2.length, 1)
  check("Next on page 2: key", page2[0]?.elementKey, "page2_q")
}

{
  const answers: FormAnswers = { page1_q: ["yes"] }
  const page1 = validateAnswersInGroup(elements, answers, "Page One")
  check("page 1 answered: Next ok", page1.length, 0)
  const page2 = validateAnswersInGroup(elements, answers, "Page Two")
  check("page 2 still missing", page2.length, 1)
}

console.log("client-form-next.selftest.ts: ok")
