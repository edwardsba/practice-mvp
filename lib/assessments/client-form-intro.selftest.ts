/**
 * Round CL.1 (C): client form intros come from assessment_definitions.client_intro,
 * falling back to the single shared default when empty (AS-1, CP-1).
 */

import assert from "node:assert/strict"

import {
  clientFormIntro,
  DEFAULT_CLIENT_FORM_INTRO,
} from "@/lib/assessments/client-form-copy"
import { BACKGROUND_SR_CLIENT_INTRO } from "@/lib/assessments/definitions/background-sr"
import { STRESSORS_CLIENT_INTRO } from "@/lib/assessments/definitions/stressors"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "shared default wording matches CP-1",
  DEFAULT_CLIENT_FORM_INTRO,
  "Please answer the following questions as honestly as you can."
)
check("null client_intro falls back to default", clientFormIntro(null), DEFAULT_CLIENT_FORM_INTRO)
check("undefined client_intro falls back to default", clientFormIntro(undefined), DEFAULT_CLIENT_FORM_INTRO)
check("empty client_intro falls back to default", clientFormIntro(""), DEFAULT_CLIENT_FORM_INTRO)
check("whitespace-only client_intro falls back to default", clientFormIntro("   \n\t  "), DEFAULT_CLIENT_FORM_INTRO)

check(
  "definition intro is used when set",
  clientFormIntro("Short intro from the definition."),
  "Short intro from the definition."
)
check(
  "definition intro is trimmed",
  clientFormIntro("  Short intro from the definition.  "),
  "Short intro from the definition."
)
check(
  "BACKGROUND_SR definition intro returned verbatim",
  clientFormIntro(BACKGROUND_SR_CLIENT_INTRO),
  "Please tell us a bit about yourself. Nothing is required — you can skip any question, and for anything sensitive you can choose \"I'd rather talk about it in person\"."
)
check(
  "STRESSORS definition intro returned verbatim",
  clientFormIntro(STRESSORS_CLIENT_INTRO),
  "These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose \"I'd rather talk about it in person\"."
)

console.log("client-form-intro.selftest.ts: ok")
