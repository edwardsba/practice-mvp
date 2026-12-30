import "server-only"

import { buildSendAssessmentChips } from "@/lib/assessments/battery-defaults"
import { loadSendableAssessments } from "@/lib/assessments/load-sendable-assessments"
import { estimatedLinkExpiry, buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"

type Plan = Awaited<ReturnType<typeof loadActiveTreatmentPlanSummary>>

/** What the send panel needs to write to one client (PN-7), wherever it is opened from. */
export async function loadClientSendSetup(input: {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  client: { firstName: string; preferredName: string | null; email: string | null }
  /** When the page has the active treatment plan already. */
  plan?: Plan
}) {
  const { clientId, practiceId, practitionerProfileId, client } = input
  const [plan, emailContext, sendable] = await Promise.all([
    input.plan === undefined ? loadActiveTreatmentPlanSummary(clientId, practiceId) : input.plan,
    getQuestionnaireEmailContext(practiceId, practitionerProfileId),
    loadSendableAssessments(),
  ])
  return {
    clientId,
    practiceId,
    practitionerProfileId,
    clientEmail: client.email?.trim() || null,
    /** Null when the practitioner's details aren't filled in, so nothing can be sent. */
    templateVariables: emailContext
      ? buildTemplateVariablesFromLinkResponse({
          clientFirstName: client.firstName,
          clientPreferredName: client.preferredName,
          practiceName: emailContext.practiceName,
          practitionerName: emailContext.practitionerName,
          expiresAt: estimatedLinkExpiry(),
        })
      : null,
    defaultAssessments: buildSendAssessmentChips(
      sendable,
      plan?.ongoingAssessmentsJson,
      plan?.smartGoalItems ?? []
    ),
  }
}

export type ClientSendSetup = Awaited<ReturnType<typeof loadClientSendSetup>>
