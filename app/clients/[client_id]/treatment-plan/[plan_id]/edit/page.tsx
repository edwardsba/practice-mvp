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
import {
  formatTreatmentPlanMedicationLine,
  medicationSupervisionForTreatmentPlan,
} from "@/lib/client-background/medication"
import {
  loadMedicationSupervisionForClient,
  loadProfessionalsByIds,
} from "@/lib/medical-contacts/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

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

  // An older version can't be edited, but it can be read.
  if (!plan.isActive) {
    redirect(`/clients/${clientId}/treatment-plan/${planId}`)
  }

  const [crisisPlanSummary, medication] = await Promise.all([
    loadActiveCrisisPlanSummary(clientId, context.practiceId),
    loadMedicationSupervisionForClient(clientId, context.practiceId),
  ])
  const supervisingProfessionals = plan.medicationSupervisionJson
    ? []
    : await loadProfessionalsByIds(
        context.practiceId,
        medication.supervisingProfessionalId
          ? [medication.supervisingProfessionalId]
          : [],
      )
  const initialMedicationSupervision =
    plan.medicationSupervisionJson ??
    medicationSupervisionForTreatmentPlan(medication, supervisingProfessionals)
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
          title={clientName}
          summary={`Version ${plan.versionNumber} · Saving creates version ${plan.versionNumber + 1} and archives prior versions.`}
        />

        <TreatmentPlanForm
          clientId={clientId}
          sourcePlanId={planId}
          initialPlan={plan}
          isNewVersion
          cancelHref={`/clients/${clientId}/treatment-plan/${planId}`}
          crisisPlanSummary={crisisPlanSummary}
          initialMedicationSupervision={initialMedicationSupervision}
          medicationSupervisedLine={medicationSupervisedLine}
          clientDateOfBirth={client.dateOfBirth}
        />

        <EntityDeleteSection
          kind="treatment_plan"
          id={planId}
          deleteAction={deleteTreatmentPlan.bind(
            null,
            planId,
            context.practiceId,
          )}
        />
      </PageBody>
    </AppShell>
  )
}
