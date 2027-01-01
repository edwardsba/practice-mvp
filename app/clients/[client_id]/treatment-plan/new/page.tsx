import { notFound, redirect } from "next/navigation"

import { TreatmentPlanForm } from "@/components/treatment-plan/treatment-plan-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { documentHref } from "@/lib/documents/kinds"
import { findClientPlan } from "@/lib/documents/versions"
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
  // A client has one of these. A second one is an edit of the first.
  const existing = await findClientPlan("treatment_plan", clientId, context.practiceId)
  if (existing) {
    redirect(documentHref("treatment_plan", clientId, existing))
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
          title={asTyped(clientName)}
        />

        <TreatmentPlanForm
          clientId={clientId}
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
