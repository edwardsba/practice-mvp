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
import { clientNameToGreet } from "@/lib/clients/client-name"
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
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { clientNameOnScreen } from "@/lib/clients/client-name"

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

  const [live, emailContext] = await Promise.all([
    loadTreatmentPlanLinked(clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId,
    ),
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
          title={clientName}
          summary={page.summary}
          badge={<DocumentBadge page={page} />}
        />

        <DocumentNotices page={page} />

        <TreatmentPlanView
          page={page}
          plan={plan}
          clientId={clientId}
          crisisPlanSummary={linked.crisisPlan}
          medicationSupervisedLine={linked.medicationLine}
          clientEmail={client.email?.trim() || null}
          templateVariables={{
            client_first_name: clientNameToGreet({
              firstName: client.firstName,
              preferredName: client.preferredName,
            }),
            practice_name: emailContext?.practiceName ?? "your practice",
            practitioner_name:
              emailContext?.practitionerName ?? "your practitioner",
          }}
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
