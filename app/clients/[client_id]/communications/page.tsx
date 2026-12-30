import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { CommunicationsPageClient } from "@/app/clients/[client_id]/communications/communications-page-client"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { loadCommunicationsForClient } from "@/lib/communications/load"
import { db } from "@/lib/db"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"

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
    emails,
    activeTreatmentPlan,
  ] = await Promise.all([
    loadCommunicationsForClient(clientId, context.practiceId),
    loadActiveTreatmentPlanSummary(clientId, context.practiceId),
  ])

  const send = await loadClientSendSetup({
    clientId,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    client,
    plan: activeTreatmentPlan,
  })
  const { templateVariables: questionnaireTemplateVariables, ...sendSetup } = send
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const preferences = {
    commsOptOut: client.commsOptOut,
    reminderOptOut: client.reminderOptOut,
    preSessionOptOut: client.preSessionOptOut,
    postSessionOptOut: client.postSessionOptOut,
    adminCommsOptOut: client.adminCommsOptOut,
    onlineBookingPermitted: client.onlineBookingPermitted,
  }

  const serializedCommunications = emails.map((communication) => ({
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
          clientEmail={sendSetup.clientEmail}
          practiceId={context.practiceId}
          practitionerProfileId={context.practitionerProfileId}
          templateVariables={questionnaireTemplateVariables}
          defaultAssessments={sendSetup.defaultAssessments}
          emails={serializedCommunications}
          preferences={preferences}
        />
      </PageBody>
    </AppShell>
  )
}
