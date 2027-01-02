import { CONTACT_DETAILS_COLUMNS } from "@/lib/clients/contact-columns"
import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { CommunicationsPageClient } from "@/app/clients/[client_id]/communications/communications-page-client"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"

export default async function ClientCommunicationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter } = await searchParams
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select(CONTACT_DETAILS_COLUMNS)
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
    first,
    activeTreatmentPlan,
  ] = await Promise.all([
    findList("communicationHistory", { filter, clientId, count: LIST_SHOWN }),
    loadActiveTreatmentPlanSummary(clientId, context.practiceId),
  ])

  if (!first) notFound()

  const send = await loadClientSendSetup({
    clientId,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    client,
    plan: activeTreatmentPlan,
  })
  const { templateVariables: questionnaireTemplateVariables, ...sendSetup } = send
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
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
          first={first}
          preferences={client}
        />
      </PageBody>
    </AppShell>
  )
}
