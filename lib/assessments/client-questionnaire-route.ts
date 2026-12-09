/**
 * Client /q/[token] route choice by assessment template (TB.2 / AT-14).
 * Pure — no database.
 */

export type ClientAssessmentRoute = "questionnaire" | "client_form" | "unsupported"

export function clientAssessmentRouteForTemplate(
  template: string | null | undefined
): ClientAssessmentRoute {
  if (template === "questionnaire") return "questionnaire"
  if (template === "client_form") return "client_form"
  return "unsupported"
}
