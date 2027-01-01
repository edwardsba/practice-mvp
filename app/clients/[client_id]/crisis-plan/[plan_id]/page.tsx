import { notFound } from "next/navigation"

import { CrisisPlanView } from "@/components/crisis-plan/crisis-plan-view"
import { AppShell } from "@/components/app-shell"
import {
  DocumentBadge,
  DocumentNotices,
  PreviousVersions,
} from "@/components/shared/document"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { recordView } from "@/lib/audit/record-opened"
import { loadDocumentSend } from "@/lib/email/send-document-email"
import {
  loadCrisisPlanForPractice,
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { loadDocumentPage } from "@/lib/documents/documents"
import { frozenCrisisPlan } from "@/lib/documents/rules"
import {
  clientNameOnRecord,
  clientNameOnScreen,
} from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function CrisisPlanViewPage({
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

  const [plan, page] = await Promise.all([
    loadCrisisPlanForPractice(planId, clientId, context.practiceId),
    loadDocumentPage("crisis_plan", planId, context.practiceId),
  ])
  if (!plan || !page) {
    notFound()
  }

  // A finalised plan shows the contacts it was finalised with.
  const frozen = frozenCrisisPlan(plan.frozenJson)
  const [contacts, send] = await Promise.all([
    frozen?.contacts ?? loadEmergencyContacts(clientId, context.practiceId),
    loadDocumentSend("crisis_plan", planId, context),
  ])

  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })
  const clientRecordName = clientNameOnRecord({
    firstName: client.firstName,
    lastName: client.lastName,
  })

  recordView(context, {
    clientId,
    eventType: "crisis_plan.viewed",
    entityType: "crisis_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/crisis-plan/[plan_id]">
        <PageHeader
          page="/clients/[client_id]/crisis-plan/[plan_id]"
          data={{ clientId, clientName, planId }}
          kicker="Crisis plan"
          title={asTyped(clientName)}
          summary={page.summary}
          badge={<DocumentBadge page={page} />}
        />

        <DocumentNotices page={page} />

        <CrisisPlanView
          page={page}
          plan={plan}
          contacts={contacts}
          clientName={clientRecordName}
          send={send}
        />

        <PreviousVersions
          page="/clients/[client_id]/crisis-plan/[plan_id]"
          kind="crisis_plan"
          clientId={clientId}
          versions={page.otherVersions}
        />
      </PageBody>
    </AppShell>
  )
}
