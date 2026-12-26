import assert from "node:assert/strict"

import { requiredAnswerCountMessage } from "@/lib/assessments/submit-error-copy"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("1 question", requiredAnswerCountMessage(1), "1 question needs an answer.")
check("3 questions", requiredAnswerCountMessage(3), "3 questions need an answer.")
check("0 → empty", requiredAnswerCountMessage(0), "")

console.log("submit-error-copy.selftest.ts: ok")
