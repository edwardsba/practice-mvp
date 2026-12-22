import { notFound } from "next/navigation"

import { TreatmentPlanForm } from "@/components/treatment-plan/treatment-plan-form"
import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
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
      : []
  )
  const initialMedicationSupervision = medicationSupervisionForTreatmentPlan(
    medication,
    supervisingProfessionals
  )
  const medicationSupervisedLine = formatTreatmentPlanMedicationLine(
    initialMedicationSupervision
  )

  const clientName = `${client.firstName} ${client.lastName}`

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/clients/[client_id]/treatment-plan/new"
          data={{ clientId, clientName }}
        />
      </div>
      <EntityPageHeader
        kicker="Treatment plan"
        name={clientName}
        subheading="New treatment plan"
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
    </AppShell>
  )
}
