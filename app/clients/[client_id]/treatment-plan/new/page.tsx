import { notFound } from "next/navigation"

import { TreatmentPlanForm } from "@/components/treatment-plan/treatment-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"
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

export default async function NewTreatmentPlanPage({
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
  const initialMedicationSupervision = medicationSupervisionForTreatmentPlan(
    medication,
    supervisingProfessionals,
  )
  const medicationSupervisedLine = formatTreatmentPlanMedicationLine(
    initialMedicationSupervision,
  )

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/treatment-plan/new">
        <PageHeader
          page="/clients/[client_id]/treatment-plan/new"
          data={{ clientId, clientName }}
          kicker="New treatment plan"
          title={clientName}
        />

        <TreatmentPlanForm
          clientId={clientId}
          sourcePlanId={null}
          cancelHref={`/clients/${clientId}`}
          crisisPlanSummary={crisisPlanSummary}
          initialMedicationSupervision={initialMedicationSupervision}
          medicationSupervisedLine={medicationSupervisedLine}
          clientDateOfBirth={client.dateOfBirth}
        />
      </PageBody>
    </AppShell>
  )
}
