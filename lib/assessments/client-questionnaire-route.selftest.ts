import assert from "node:assert/strict"

import { clientAssessmentRouteForTemplate } from "@/lib/assessments/client-questionnaire-route"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "questionnaire → new questionnaire page",
  clientAssessmentRouteForTemplate("questionnaire"),
  "questionnaire"
)
check(
  "client_form → client-assessment-form",
  clientAssessmentRouteForTemplate("client_form"),
  "client_form"
)
check(
  "practitioner_assessment unsupported on /q",
  clientAssessmentRouteForTemplate("practitioner_assessment"),
  "unsupported"
)
check(
  "imported unsupported on /q",
  clientAssessmentRouteForTemplate("imported"),
  "unsupported"
)
check("null unsupported", clientAssessmentRouteForTemplate(null), "unsupported")

console.log("client-questionnaire-route.selftest.ts: ok")
