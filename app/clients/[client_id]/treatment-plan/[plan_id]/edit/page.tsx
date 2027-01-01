import { notFound, redirect } from "next/navigation"

import { deleteTreatmentPlan } from "@/app/clients/[client_id]/treatment-plan/actions"
import { TreatmentPlanForm } from "@/components/treatment-plan/treatment-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { recordView } from "@/lib/audit/record-opened"
import {
  loadTreatmentPlanForPractice,
  verifyClientInPractice,
} from "@/lib/treatment-plans/load"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { loadDocumentPage } from "@/lib/documents/documents"
import { documentHref } from "@/lib/documents/kinds"
import { savesAsDraft } from "@/lib/ui/message-words"
import {
  formatTreatmentPlanMedicationLine,
  medicationSupervisionForTreatmentPlan,
} from "@/lib/client-background/medication"
import {
  loadMedicationSupervisionForClient,
  loadProfessionalsByIds,
} from "@/lib/medical-contacts/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function EditTreatmentPlanPage({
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

  const plan = await loadTreatmentPlanForPractice(
    planId,
    clientId,
    context.practiceId,
  )
  if (!plan) {
    notFound()
  }

  // Edit always works on the one draft (DP-11). A replaced version is only read.
  const page = await loadDocumentPage("treatment_plan", planId, context.practiceId)
  if (!page || page.status === "replaced") {
    redirect(documentHref("treatment_plan", clientId, planId))
  }
  if (page.draftId) {
    redirect(`${documentHref("treatment_plan", clientId, page.draftId)}/edit`)
  }

  const [crisisPlanSummary, medication] = await Promise.all([
    loadActiveCrisisPlanSummary(clientId, context.practiceId),
    loadMedicationSupervisionForClient(clientId, context.practiceId),
  ])
  const supervisingProfessionals = await loadProfessionalsByIds(
    context.practiceId,
    medication.supervisingProfessionalId
      ? [medication.supervisingProfessionalId]
      : [],
  )
  // As it is now, so an update starts with it filled in.
  const initialMedicationSupervision = medicationSupervisionForTreatmentPlan(
    medication,
    supervisingProfessionals,
  )
  const medicationSupervisedLine = formatTreatmentPlanMedicationLine(
    initialMedicationSupervision,
  )

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  recordView(context, {
    clientId,
    eventType: "treatment_plan.viewed",
    entityType: "treatment_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/treatment-plan/[plan_id]/edit">
        <PageHeader
          page="/clients/[client_id]/treatment-plan/[plan_id]/edit"
          data={{ clientId, clientName, planId }}
          kicker="Edit treatment plan"
          title={asTyped(clientName)}
          summary={page.status === "draft" ? page.summary : savesAsDraft(page.versionNumber)}
        />

        <TreatmentPlanForm
          clientId={clientId}
          initialPlan={plan}
          isNewVersion={page.status !== "draft"}
          cancelHref={`/clients/${clientId}/treatment-plan/${planId}`}
          crisisPlanSummary={crisisPlanSummary}
          initialMedicationSupervision={initialMedicationSupervision}
          medicationSupervisedLine={medicationSupervisedLine}
          clientDateOfBirth={client.dateOfBirth}
        />

        {page.status === "draft" ? (
          <EntityDeleteSection
            kind="treatment_plan"
            id={planId}
            deleteAction={deleteTreatmentPlan.bind(
              null,
              planId,
              context.practiceId,
            )}
          />
        ) : null}
      </PageBody>
    </AppShell>
  )
}
