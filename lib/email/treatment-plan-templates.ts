import { resolveTemplate } from "@/lib/email/templates"

export const DEFAULT_TREATMENT_PLAN_SUBJECT =
  "Your Treatment Plan from {practice_name}"

export const DEFAULT_TREATMENT_PLAN_MESSAGE = `Hi {client_first_name},

Please find your treatment plan attached.

{practitioner_name}
{practice_name}`

export type TreatmentPlanEmailVariables = {
  client_first_name: string
  practice_name: string
  practitioner_name: string
}

export function getDefaultTreatmentPlanEmailDraft(
  variables: TreatmentPlanEmailVariables
): { subject: string; message: string } {
  return {
    subject: resolveTemplate(DEFAULT_TREATMENT_PLAN_SUBJECT, variables),
    message: resolveTemplate(DEFAULT_TREATMENT_PLAN_MESSAGE, variables),
  }
}
