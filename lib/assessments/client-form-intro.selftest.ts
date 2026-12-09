/**
 * Round TB.1: client form instructions come from assessment_definitions.instructions
 * (AT-5). Left out when null / empty — no shared default fallback.
 */

import assert from "node:assert/strict"

import { clientFormIntro } from "@/lib/assessments/client-form-copy"
import { BACKGROUND_SR_CLIENT_INTRO } from "@/lib/assessments/definitions/background-sr"
import { STRESSORS_CLIENT_INTRO } from "@/lib/assessments/definitions/stressors"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("null instructions → empty (left out)", clientFormIntro(null), "")
check("undefined instructions → empty", clientFormIntro(undefined), "")
check("empty instructions → empty", clientFormIntro(""), "")
check("whitespace-only instructions → empty", clientFormIntro("   \n\t  "), "")

check(
  "definition instructions are used when set",
  clientFormIntro("Short intro from the definition."),
  "Short intro from the definition."
)
check(
  "definition instructions are trimmed",
  clientFormIntro("  Short intro from the definition.  "),
  "Short intro from the definition."
)
check(
  "BACKGROUND_SR instructions returned verbatim",
  clientFormIntro(BACKGROUND_SR_CLIENT_INTRO),
  "Please tell us a bit about yourself. Nothing is required — you can skip any question, and for anything sensitive you can choose \"I'd rather talk about it in person\"."
)
check(
  "STRESSORS instructions returned verbatim",
  clientFormIntro(STRESSORS_CLIENT_INTRO),
  "These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose \"I'd rather talk about it in person\"."
)

console.log("client-form-intro.selftest.ts: ok")
