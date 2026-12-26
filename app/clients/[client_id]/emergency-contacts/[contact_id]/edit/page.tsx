import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { EmergencyContactEditForm } from "@/app/clients/[client_id]/emergency-contacts/[contact_id]/edit/emergency-contact-edit-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { loadEmergencyContactById } from "@/lib/crisis-plans/load"
import { db } from "@/lib/db"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditEmergencyContactPage({
  params,
}: {
  params: Promise<{ client_id: string; contact_id: string }>
}) {
  const { client_id: clientId, contact_id: contactId } = await params
  const context = await requirePractitionerContext()

  const contact = await loadEmergencyContactById(
    contactId,
    clientId,
    context.practiceId,
  )

  if (!contact) {
    notFound()
  }

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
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

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/emergency-contacts/[contact_id]/edit">
        <PageHeader
          page="/clients/[client_id]/emergency-contacts/[contact_id]/edit"
          data={{ clientId, clientName, contactId }}
          kicker="Edit emergency contact"
          title={clientName}
          summary={contact.name}
        />

        <SectionCard title="Contact details">
          <EmergencyContactEditForm clientId={clientId} contact={contact} />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
