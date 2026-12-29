import { notFound, redirect } from "next/navigation"

import { deleteCrisisPlan } from "@/app/clients/[client_id]/crisis-plan/actions"
import { CrisisPlanForm } from "@/components/crisis-plan/crisis-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { recordView } from "@/lib/audit/record-opened"
import {
  loadCrisisPlanForPractice,
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditCrisisPlanPage({
  params,
}: {
  params: Promise<{ client_id: string; plan_id: string }>
}) {
  const { client_id: clientId, plan_id: planId } = await params
  const context = await requirePractitionerContext()

  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    notFound()
  }

  const plan = await loadCrisisPlanForPractice(
    planId,
    clientId,
    context.practiceId,
  )
  if (!plan) {
    notFound()
  }
  // An older version can't be edited, but it can be read.
  if (!plan.isActive) {
    redirect(`/clients/${clientId}/crisis-plan/${planId}`)
  }

  const contacts = await loadEmergencyContacts(clientId, context.practiceId)
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  recordView(context, {
    clientId,
    eventType: "crisis_plan.viewed",
    entityType: "crisis_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/crisis-plan/[plan_id]/edit">
        <PageHeader
          page="/clients/[client_id]/crisis-plan/[plan_id]/edit"
          data={{ clientId, clientName, planId }}
          kicker="Edit crisis plan"
          title={clientName}
          summary={`Version ${plan.versionNumber} · Saving creates version ${plan.versionNumber + 1} and archives prior versions.`}
        />

        <CrisisPlanForm
          clientId={clientId}
          sourcePlanId={planId}
          initialPlan={plan}
          initialContacts={contacts}
          cancelHref={`/clients/${clientId}/crisis-plan/${planId}`}
        />

        <EntityDeleteSection
          kind="crisis_plan"
          id={planId}
          deleteAction={deleteCrisisPlan.bind(null, planId, context.practiceId)}
        />
      </PageBody>
    </AppShell>
  )
}
