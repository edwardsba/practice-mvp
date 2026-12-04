import assert from "node:assert/strict"

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  inPersonLinedRowPrompt,
  isPromptOnlyAnswer,
  pendingInPersonAskCount,
  pendingInPersonAsksForSection,
} from "@/lib/client-background/interview-in-person"
import { emptyDemographics } from "@/lib/client-background/types"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const promptOnly = { label: "I'd rather talk about it in person" }
check("prompt-only detected", isPromptOnlyAnswer(promptOnly), true)
check("applied answer is not prompt-only", isPromptOnlyAnswer({ label: "Yes", apply: true }), false)
check("null is not prompt-only", isPromptOnlyAnswer(null), false)

check(
  "in person with empty file → blocks Confirm, no note",
  inPersonLinedRowPrompt(promptOnly, false),
  {
    clientLabel: "I'd rather talk about it in person",
    note: null,
    blocksConfirm: true,
  }
)
check(
  "in person cleared by file Yes/No → Confirm free",
  inPersonLinedRowPrompt(promptOnly, true),
  {
    clientLabel: "I'd rather talk about it in person",
    note: null,
    blocksConfirm: false,
  }
)

const suggestions: ClientBackgroundSuggestions = {
  identity: {},
  education: {},
  occupation: { financialConcerns: promptOnly },
  living: {},
}
const empty = emptyDemographics()
check(
  "section 9 pending count while file empty",
  pendingInPersonAskCount(9, suggestions, empty),
  1
)
check(
  "section 9 pending cleared when file has No",
  pendingInPersonAskCount(9, suggestions, {
    ...empty,
    occupation: { ...empty.occupation, financialConcerns: false },
  }),
  0
)
check("other sections ignore money in-person", pendingInPersonAskCount(10, suggestions, empty), 0)
check(
  "yes/no money answer does not block Confirm",
  pendingInPersonAskCount(
    9,
    {
      ...suggestions,
      occupation: { financialConcerns: { label: "Yes", apply: true } },
    },
    empty
  ),
  0
)
check(
  "asks for section lists the money prompt",
  pendingInPersonAsksForSection(9, suggestions, empty).map((p) => p.clientLabel),
  ["I'd rather talk about it in person"]
)

console.log("interview-in-person.selftest.ts: ok")
