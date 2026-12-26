/**
 * DB-free: validateAnswers ignores hidden sub-questions (AT-9 / AT-24).
 */

import assert from "node:assert/strict"

import {
  validateAnswers,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { requiredAnswerCountMessage } from "@/lib/assessments/submit-error-copy"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const elements: FormElement[] = [
  {
    elementKey: "parent",
    elementType: "yes_no",
    questionText: "Parent?",
    groupLabel: "A. Section",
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
    allowInPerson: false,
    listConfig: null,
  },
  {
    elementKey: "child",
    elementType: "short_text",
    questionText: "Follow-up",
    groupLabel: "A. Section",
    subgroupLabel: null,
    displayOrder: 20,
    isRequired: true,
    parentElementKey: "parent",
    showWhen: { key: "parent", in: ["yes"] },
    requiredGroupKey: null,
    helpText: null,
    options: [],
    allowInPerson: false,
    listConfig: null,
  },
]

{
  const answers: FormAnswers = { parent: ["no"] }
  const errors = validateAnswers(elements, answers)
  check("hidden child not required when parent is no", errors.length, 0)
  check("count line empty", requiredAnswerCountMessage(errors.length), "")
}

{
  const answers: FormAnswers = { parent: ["yes"] }
  const errors = validateAnswers(elements, answers)
  check("visible child is required", errors.length, 1)
  check("error key is child", errors[0]?.elementKey, "child")
  check(
    "count wording",
    requiredAnswerCountMessage(errors.length),
    "1 question needs an answer."
  )
}

{
  const answers: FormAnswers = {}
  const errors = validateAnswers(elements, answers)
  check("only parent missing when child hidden", errors.length, 1)
  check("error key is parent", errors[0]?.elementKey, "parent")
}

console.log("hidden-required.selftest.ts: ok")
