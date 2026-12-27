import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { ScrollToOpenPanel } from "@/app/clients/[client_id]/edit/scroll-to-open-panel"
import { deleteClient } from "@/app/clients/actions"
import { ClientEditCards } from "@/components/clients/client-edit-cards"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import {
  loadBackgroundInterviewCard,
  loadClientBackground,
  loadReasonSupport,
} from "@/lib/client-background/load"
import { ensureFamilyOfOrigin } from "@/lib/client-background/mutations"
import { emptyBlockAnswers } from "@/lib/client-background/types"
import { formatCommunicationSummary } from "@/lib/clients/communication-summary"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { parseEditDetailsOpenParam } from "@/lib/clients/edit-details-panels"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { db } from "@/lib/db"
import { loadMedicalContactsWithSupervises } from "@/lib/medical-contacts/load"

export default async function EditClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ open?: string | string[] }>
}) {
  const { client_id: clientId } = await params
  const query = await searchParams
  const openPanel = parseEditDetailsOpenParam(query.open)
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
      dateOfBirth: clients.dateOfBirth,
      email: clients.email,
      phone: clients.phone,
      address: clients.address,
      notes: clients.notes,
      clientStatus: clients.clientStatus,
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

  await ensureFamilyOfOrigin({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
  })

  const [background, interview, reasonSupport, medicalBundle] =
    await Promise.all([
      loadClientBackground(clientId, context.practiceId),
      loadBackgroundInterviewCard(clientId, context.practiceId),
      loadReasonSupport(clientId, context.practiceId, null),
      loadMedicalContactsWithSupervises(clientId, context.practiceId),
    ])

  if (!background) {
    notFound()
  }

  let emergencyContacts: Awaited<ReturnType<typeof loadEmergencyContacts>> = []
  try {
    emergencyContacts = await loadEmergencyContacts(
      clientId,
      context.practiceId,
    )
  } catch {
    emergencyContacts = []
  }

  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })
  const communicationSummary = formatCommunicationSummary({
    commsOptOut: client.commsOptOut,
    reminderOptOut: client.reminderOptOut,
    preSessionOptOut: client.preSessionOptOut,
    postSessionOptOut: client.postSessionOptOut,
    adminCommsOptOut: client.adminCommsOptOut,
    onlineBookingPermitted: client.onlineBookingPermitted,
  })

  const medicalContactItems = medicalBundle.contacts.map((contact) => ({
    medicalContactId: contact.medicalContactId,
    professionalId: contact.professionalId,
    isMain: contact.isMain,
    isResolvedMain: contact.isResolvedMain,
    notes: contact.notes,
    supervisesLine: contact.supervisesLine,
    professional: contact.professional,
  }))

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/edit">
        <PageHeader
          page="/clients/[client_id]/edit"
          data={{ clientId, clientName }}
          kicker="Edit client"
          title={clientName}
        />

        <ScrollToOpenPanel panelId={openPanel} />

        <ClientEditCards
          clientId={clientId}
          clientName={clientName}
          firstName={client.firstName}
          clientStatus={client.clientStatus}
          contact={client}
          openPanel={openPanel}
          demographics={background.demographics}
          relationships={background.relationships}
          blocks={background.relationshipBlocks ?? []}
          blockAnswers={background.blockAnswers ?? emptyBlockAnswers()}
          relationshipStatus={background.relationshipStatus}
          dateOfBirth={background.dateOfBirth}
          events={background.events}
          screening={interview?.latest?.screening ?? {}}
          professionals={reasonSupport.professionals}
          medicalContacts={medicalBundle.contacts.map((row) => row.professional)}
          medicalContactItems={medicalContactItems}
          medication={background.medication ?? null}
          issues={background.issues ?? []}
          emergencyContacts={emergencyContacts}
          communicationSummary={communicationSummary}
        />

        <EntityDeleteSection
          kind="client"
          id={clientId}
          deleteAction={deleteClient.bind(null, clientId)}
        />
      </PageBody>
    </AppShell>
  )
}
