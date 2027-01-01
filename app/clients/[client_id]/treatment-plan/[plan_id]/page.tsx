import { recordView } from "@/lib/audit/record-opened"
import { notFound } from "next/navigation"

import { TreatmentPlanView } from "@/components/treatment-plan/treatment-plan-view"
import { AppShell } from "@/components/app-shell"
import {
  DocumentBadge,
  DocumentNotices,
  PreviousVersions,
} from "@/components/shared/document"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  loadTreatmentPlanForPractice,
  verifyClientInPractice,
} from "@/lib/treatment-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { loadDocumentPage } from "@/lib/documents/documents"
import { frozenTreatmentPlan } from "@/lib/documents/rules"
import { loadTreatmentPlanLinked } from "@/lib/treatment-plans/generate-pdf"
import {
  formatTreatmentPlanMedicationLine,
} from "@/lib/client-background/medication"
import { loadDocumentSend } from "@/lib/email/send-document-email"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function TreatmentPlanViewPage({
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
    loadTreatmentPlanForPractice(planId, clientId, context.practiceId),
    loadDocumentPage("treatment_plan", planId, context.practiceId),
  ])
  if (!plan || !page) {
    notFound()
  }

  const [live, send] = await Promise.all([
    loadTreatmentPlanLinked(clientId, context.practiceId),
    loadDocumentSend("treatment_plan", planId, context),
  ])
  // A finalised plan shows what it was finalised with.
  const linked = frozenTreatmentPlan(plan.frozenJson) ?? {
    ...live,
    medicationLine: plan.medicationSupervisionJson
      ? formatTreatmentPlanMedicationLine(plan.medicationSupervisionJson)
      : live.medicationLine,
  }

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  recordView(context, {
    clientId,
    eventType: "treatment_plan.viewed",
    entityType: "treatment_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/treatment-plan/[plan_id]">
        <PageHeader
          page="/clients/[client_id]/treatment-plan/[plan_id]"
          data={{ clientId, clientName, planId }}
          kicker="Treatment plan"
          title={asTyped(clientName)}
          summary={page.summary}
          badge={<DocumentBadge page={page} />}
        />

        <DocumentNotices page={page} />

        <TreatmentPlanView
          page={page}
          plan={plan}
          linked={linked}
          send={send}
        />

        <PreviousVersions
          page="/clients/[client_id]/treatment-plan/[plan_id]"
          kind="treatment_plan"
          clientId={clientId}
          versions={page.otherVersions}
        />
      </PageBody>
    </AppShell>
  )
}
