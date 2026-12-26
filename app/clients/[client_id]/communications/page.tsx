import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { CommunicationsPageClient } from "@/app/clients/[client_id]/communications/communications-page-client"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { clients } from "@/db/schema"
import { buildSendAssessmentChips } from "@/lib/assessments/battery-defaults"
import { loadSendableAssessments } from "@/lib/assessments/load-sendable-assessments"
import { requirePractitionerContext } from "@/lib/auth"
import { loadCommunicationsForClient } from "@/lib/communications/load"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

function estimatedLinkExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

export default async function ClientCommunicationsPage({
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
      commsOptOut: clients.commsOptOut,
      reminderOptOut: clients.reminderOptOut,
      preSessionOptOut: clients.preSessionOptOut,
      postSessionOptOut: clients.postSessionOptOut,
      adminCommsOptOut: clients.adminCommsOptOut,
      onlineBookingPermitted: clients.onlineBookingPermitted,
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

  const [
    communications,
    activeTreatmentPlan,
    emailContext,
    sendableAssessments,
  ] = await Promise.all([
    loadCommunicationsForClient(clientId, context.practiceId),
    loadActiveTreatmentPlanSummary(clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId,
    ),
    loadSendableAssessments(),
  ])

  const clientEmail = client.email?.trim() || null
  const estimatedExpiry = estimatedLinkExpiry()
  const questionnaireTemplateVariables = emailContext
    ? buildTemplateVariablesFromLinkResponse({
        clientFirstName: client.firstName,
        clientPreferredName: client.preferredName,
        practiceName: emailContext.practiceName,
        practitionerName: emailContext.practitionerName,
        expiresAt: estimatedExpiry,
      })
    : null
  const defaultBatteryAssessments = buildSendAssessmentChips(
    sendableAssessments,
    activeTreatmentPlan?.ongoingAssessmentsJson,
    activeTreatmentPlan?.smartGoalItems ?? [],
  )
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const preferences = {
    commsOptOut: client.commsOptOut,
    reminderOptOut: client.reminderOptOut,
    preSessionOptOut: client.preSessionOptOut,
    postSessionOptOut: client.postSessionOptOut,
    adminCommsOptOut: client.adminCommsOptOut,
    onlineBookingPermitted: client.onlineBookingPermitted,
  }

  const serializedCommunications = communications.map((communication) => ({
    communicationId: communication.communicationId,
    sentAt: communication.sentAt.toISOString(),
    templateType: communication.templateType,
    toEmail: communication.toEmail,
    ccEmail: communication.ccEmail,
    bccEmail: communication.bccEmail,
    subject: communication.subject,
    messageText: communication.messageText,
    status: communication.status,
    errorMessage: communication.errorMessage,
  }))

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/communications">
        <CommunicationsPageClient
          clientId={clientId}
          clientName={clientName}
          clientEmail={clientEmail}
          practiceId={context.practiceId}
          practitionerProfileId={context.practitionerProfileId}
          templateVariables={questionnaireTemplateVariables}
          defaultAssessments={defaultBatteryAssessments}
          communications={serializedCommunications}
          preferences={preferences}
        />
      </PageBody>
    </AppShell>
  )
}
