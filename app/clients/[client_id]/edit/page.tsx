import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { ContactDetailsForm } from "@/components/clients/contact-details-form"
import { ScrollToOpenPanel } from "@/app/clients/[client_id]/edit/scroll-to-open-panel"
import { deleteClient } from "@/app/clients/actions"
import { ClientEditExpandCard } from "@/components/clients/client-edit-expand-card"
import { ClientStatusControl } from "@/components/clients/client-status-control"
import {
  DemographicsSection,
  LivingSituationSection,
} from "@/components/client-background/demographics-section"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import { EmergencyContactsSection } from "@/components/emergency-contacts/emergency-contacts-section"
import { MedicalContactsSection } from "@/components/medical-contacts/medical-contacts-section"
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
import {
  editDetailsPanelElementId,
  parseEditDetailsOpenParam,
} from "@/lib/clients/edit-details-panels"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { db } from "@/lib/db"
import { loadMedicalContactsWithSupervises } from "@/lib/medical-contacts/load"

export default async function EditClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ open?: string | string[]; saved?: string | string[] }>
}) {
  const { client_id: clientId } = await params
  const query = await searchParams
  const openPanel = parseEditDetailsOpenParam(query.open)
  const showSaved =
    (Array.isArray(query.saved) ? query.saved[0] : query.saved) === "1"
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

        <>
          <ClientEditExpandCard
            id={editDetailsPanelElementId("details")}
            title="Details"
            defaultExpanded={openPanel === "details"}
            expandedContent={
              <div className="space-y-8">
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">Account status</h3>
                  <ClientStatusControl
                    clientId={clientId}
                    currentStatus={client.clientStatus}
                  />
                </section>

                <section className="space-y-3 border-t pt-6">
                  <h3 className="text-sm font-semibold">Contact information</h3>
                  <ContactDetailsForm
                    clientId={clientId}
                    client={{ ...client, notes: client.notes }}
                    mode="page"
                    showNotes
                    redirectPanel="details"
                    showSaved={showSaved && openPanel === "details"}
                  />
                </section>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">
              Account status · Contact information
            </p>
          </ClientEditExpandCard>

          <ClientEditExpandCard
            id={editDetailsPanelElementId("demographics")}
            title="Demographics"
            defaultExpanded={openPanel === "demographics"}
            expandedContent={
              <div className="space-y-6">
                <DemographicsSection
                  clientId={clientId}
                  demographics={background.demographics}
                  contactClient={client}
                />
                <LivingSituationSection
                  clientId={clientId}
                  livingSituation={background.demographics.livingSituation}
                  relationships={background.relationships}
                />
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">
              Demographics · Living situation
            </p>
          </ClientEditExpandCard>

          <ClientEditExpandCard
            id={editDetailsPanelElementId("relationships")}
            title="Relationships"
            defaultExpanded={openPanel === "relationships"}
            expandedContent={
              <RelationshipTreeSection
                clientId={clientId}
                clientName={client.firstName || clientName}
                relationships={background.relationships}
                blocks={background.relationshipBlocks ?? []}
                blockAnswers={background.blockAnswers ?? emptyBlockAnswers()}
                relationshipStatus={background.relationshipStatus}
                dateOfBirth={background.dateOfBirth}
                events={background.events}
                hidePartnersCardChrome
                hideParentsCardChrome
              />
            }
          >
            <p className="text-sm text-muted-foreground">
              Intimate relationships and children · Primary caregivers and
              siblings
            </p>
          </ClientEditExpandCard>

          <ClientEditExpandCard
            id={editDetailsPanelElementId("history")}
            title="History"
            defaultExpanded={openPanel === "history"}
            expandedContent={
              <HistoryTreeSection
                clientId={clientId}
                clientName={client.firstName || clientName}
                dateOfBirth={background.dateOfBirth}
                events={background.events}
                relationships={background.relationships}
                screening={interview?.latest?.screening ?? {}}
                professionals={reasonSupport.professionals}
                medicalContacts={medicalBundle.contacts.map(
                  (row) => row.professional,
                )}
                issues={background.issues}
                hideChrome
              />
            }
          >
            <p className="text-sm text-muted-foreground">
              Client history · Significant other history
            </p>
          </ClientEditExpandCard>

          <ClientEditExpandCard
            id={editDetailsPanelElementId("emergency")}
            title="Emergency"
            defaultExpanded={openPanel === "emergency"}
            expandedContent={
              <div className="space-y-6">
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">Emergency contacts</h3>
                  <div className="-mx-4">
                    <EmergencyContactsSection
                      clientId={clientId}
                      contacts={emergencyContacts}
                    />
                  </div>
                </section>
                <section className="space-y-3 border-t pt-6">
                  <h3 className="text-sm font-semibold">Medical contacts</h3>
                  <MedicalContactsSection
                    clientId={clientId}
                    contacts={medicalContactItems}
                    professionals={reasonSupport.professionals}
                    medication={background.medication}
                  />
                </section>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">
              Emergency contacts · Medical contacts
            </p>
          </ClientEditExpandCard>

          <ClientEditExpandCard
            id={editDetailsPanelElementId("communication")}
            title="Communication preferences"
            defaultExpanded={openPanel === "communication"}
            expandedContent={
              <ContactDetailsForm
                clientId={clientId}
                client={client}
                mode="page"
                showNotes={false}
                redirectPanel="communication"
                showSaved={showSaved && openPanel === "communication"}
              />
            }
          >
            <p className="text-sm text-muted-foreground">
              {communicationSummary}
            </p>
          </ClientEditExpandCard>

          <EntityDeleteSection
            kind="client"
            id={clientId}
            deleteAction={deleteClient.bind(null, clientId)}
          />
        </>
      </PageBody>
    </AppShell>
  )
}
