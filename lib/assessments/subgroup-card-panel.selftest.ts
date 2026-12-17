import assert from "node:assert/strict"

import { subgroupCardNeedsPanel } from "@/lib/assessments/subgroup-card-panel"
import type { FormElement } from "@/lib/assessments/form-rules"

function element(
  partial: Pick<FormElement, "elementKey" | "elementType" | "questionText"> &
    Partial<FormElement>
): FormElement {
  return {
    groupLabel: null,
    subgroupLabel: null,
    displayOrder: 1,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [],
    ...partial,
  }
}

function check(label: string, actual: unknown, expected: unknown) {
  assert.equal(actual, expected, label)
  console.log(`ok — ${label}`)
}

const tick = element({
  elementKey: "ag_accept",
  elementType: "tick",
  questionText: "I accept",
})
const text = element({
  elementKey: "name",
  elementType: "short_text",
  questionText: "Name",
})

check(
  "unlabelled single tick → no panel",
  subgroupCardNeedsPanel(null, [tick]),
  false
)
check(
  "labelled single tick → panel",
  subgroupCardNeedsPanel("Acceptance", [tick]),
  true
)
check(
  "unlabelled tick + text → panel",
  subgroupCardNeedsPanel(null, [tick, text]),
  true
)
check(
  "unlabelled single text → panel",
  subgroupCardNeedsPanel(null, [text]),
  true
)

console.log("subgroup-card-panel.selftest.ts: ok")
