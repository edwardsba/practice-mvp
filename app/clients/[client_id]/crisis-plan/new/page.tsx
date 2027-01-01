import { notFound, redirect } from "next/navigation"

import { CrisisPlanForm } from "@/components/crisis-plan/crisis-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { documentHref } from "@/lib/documents/kinds"
import { findClientPlan } from "@/lib/documents/versions"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function NewCrisisPlanPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    notFound()
  }
  // A client has one of these. A second one is an edit of the first.
  const existing = await findClientPlan("crisis_plan", clientId, context.practiceId)
  if (existing) {
    redirect(documentHref("crisis_plan", clientId, existing))
  }

  const contacts = await loadEmergencyContacts(clientId, context.practiceId)
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/crisis-plan/new">
        <PageHeader
          page="/clients/[client_id]/crisis-plan/new"
          data={{ clientId, clientName }}
          kicker="New crisis plan"
          title={asTyped(clientName)}
        />

        <CrisisPlanForm
          clientId={clientId}
          initialContacts={contacts}
          cancelHref={`/clients/${clientId}`}
        />
      </PageBody>
    </AppShell>
  )
}
