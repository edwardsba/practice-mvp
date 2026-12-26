import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { AssessmentsTable } from "@/app/clients/[client_id]/assessments/assessments-table"
import { AddAssessmentMenu } from "@/components/assessments/add-assessment-menu"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { clients } from "@/db/schema"
import { buildSendAssessmentChips } from "@/lib/assessments/battery-defaults"
import { loadAssessmentResultsForClient } from "@/lib/assessments/load-results"
import { loadSendableAssessments } from "@/lib/assessments/load-sendable-assessments"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

function estimatedLinkExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

export default async function ClientAssessmentsPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
      email: clients.email,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true),
      ),
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const [results, activeTreatmentPlan, emailContext, sendableAssessments] =
    await Promise.all([
      loadAssessmentResultsForClient(clientId, context.practiceId),
      loadActiveTreatmentPlanSummary(clientId, context.practiceId),
      getQuestionnaireEmailContext(
        context.practiceId,
        context.practitionerProfileId,
      ),
      loadSendableAssessments(),
    ])

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const clientEmail = client.email?.trim() || null
  const estimatedExpiry = estimatedLinkExpiry()
  const templateVariables = emailContext
    ? buildTemplateVariablesFromLinkResponse({
        clientFirstName: client.firstName,
        clientPreferredName: client.preferredName,
        practiceName: emailContext.practiceName,
        practitionerName: emailContext.practitionerName,
        expiresAt: estimatedExpiry,
      })
    : null
  const defaultAssessments = buildSendAssessmentChips(
    sendableAssessments,
    activeTreatmentPlan?.ongoingAssessmentsJson,
    activeTreatmentPlan?.smartGoalItems ?? [],
  )

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments">
        <PageHeader
          page="/clients/[client_id]/assessments"
          data={{ clientId, clientName }}
          kicker="Assessments"
          title={clientName}
          summary={`${results.length} result${results.length === 1 ? "" : "s"}`}
          action={
            <AddAssessmentMenu
              clientId={clientId}
              clientEmail={clientEmail}
              practiceId={context.practiceId}
              practitionerProfileId={context.practitionerProfileId}
              templateVariables={templateVariables}
              defaultAssessments={defaultAssessments}
            />
          }
        />

        <AssessmentsTable clientId={clientId} results={results} />
      </PageBody>
    </AppShell>
  )
}
