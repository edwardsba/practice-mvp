/**
 * DB-free: AT-25 Edit visibility on results.
 */

import assert from "node:assert/strict"

import { canShowResultEdit } from "@/lib/assessments/result-edit"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "client-completed questionnaire: no Edit",
  canShowResultEdit({
    template: "questionnaire",
    completedBy: "client",
    canCompleteInSharedForm: true,
  }),
  false
)

check(
  "practitioner-completed questionnaire: Edit",
  canShowResultEdit({
    template: "questionnaire",
    completedBy: "practitioner",
    canCompleteInSharedForm: true,
  }),
  true
)

check(
  "practitioner-completed but not shared-form: no Edit",
  canShowResultEdit({
    template: "client_form",
    completedBy: "practitioner",
    canCompleteInSharedForm: false,
  }),
  false
)

check(
  "imported: no Edit",
  canShowResultEdit({
    template: "imported",
    completedBy: "practitioner",
    canCompleteInSharedForm: false,
  }),
  false
)

check(
  "LRAMP practitioner: Edit",
  canShowResultEdit({
    template: "practitioner_assessment",
    completedBy: "practitioner",
    canCompleteInSharedForm: true,
  }),
  true
)

check(
  "LRAMP somehow client: no Edit",
  canShowResultEdit({
    template: "practitioner_assessment",
    completedBy: "client",
    canCompleteInSharedForm: true,
  }),
  false
)

console.log("result-edit.selftest.ts: ok")
