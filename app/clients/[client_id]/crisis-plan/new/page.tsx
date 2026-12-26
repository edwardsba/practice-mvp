import Link from "next/link"
import { notFound } from "next/navigation"

import { CrisisPlanForm } from "@/components/crisis-plan/crisis-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"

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

  const contacts = await loadEmergencyContacts(clientId, context.practiceId)
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/crisis-plan/new">
        <PageHeader
          page="/clients/[client_id]/crisis-plan/new"
          data={{ clientId, clientName }}
          kicker="New crisis plan"
          title={clientName}
        />

        <CrisisPlanForm
          clientId={clientId}
          sourcePlanId={null}
          initialContacts={contacts}
          cancelHref={`/clients/${clientId}`}
        />
      </PageBody>
    </AppShell>
  )
}
