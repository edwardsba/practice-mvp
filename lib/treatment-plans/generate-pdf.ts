import type { TreatmentPlanRow } from "@/lib/treatment-plans/types"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import {
  formatTreatmentPlanMedicationLine,
  medicationSupervisionForTreatmentPlan,
} from "@/lib/client-background/medication"
import {
  loadMedicationSupervisionForClient,
  loadProfessionalsByIds,
} from "@/lib/medical-contacts/load"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import { drawSections } from "@/lib/pdf/draw-sections"
import { makePdf } from "@/lib/pdf/pdf-document"
import { loadPracticeName } from "@/lib/practice/practice-name"
import {
  TREATMENT_PLAN_WORDS,
  treatmentPlanSections,
  type TreatmentPlanLinked,
} from "@/lib/treatment-plans/sections"

export type TreatmentPlanPdfClient = {
  firstName: string
  lastName: string
  dateOfBirth: string | null
}

/** As it is now. A finalised plan keeps its own copy (DP-11). */
export async function loadTreatmentPlanLinked(
  clientId: string,
  practiceId: string
): Promise<TreatmentPlanLinked> {
  const [crisisPlan, medication] = await Promise.all([
    loadActiveCrisisPlanSummary(clientId, practiceId),
    loadMedicationSupervisionForClient(clientId, practiceId),
  ])
  const professionals = await loadProfessionalsByIds(
    practiceId,
    medication.supervisingProfessionalId ? [medication.supervisingProfessionalId] : []
  )
  return {
    medicationLine: formatTreatmentPlanMedicationLine(
      medicationSupervisionForTreatmentPlan(medication, professionals)
    ),
    crisisPlan,
  }
}

export async function generateTreatmentPlanPdf(
  plan: TreatmentPlanRow,
  client: TreatmentPlanPdfClient,
  linked: TreatmentPlanLinked,
  draft = false
): Promise<Buffer> {
  const practiceName = await loadPracticeName(plan.practiceId)

  return makePdf(
    {
      title: TREATMENT_PLAN_WORDS.document,
      draft,
      clientName: clientNameOnRecord({ firstName: client.firstName, lastName: client.lastName }),
      dateOfBirth: client.dateOfBirth,
      details: [
        { label: DOCUMENT_WORDS.version, value: String(plan.versionNumber) },
        { label: TREATMENT_PLAN_WORDS.startDate, value: formatDate(plan.startDate) },
        ...(plan.endDate ? [{ label: TREATMENT_PLAN_WORDS.endDate, value: formatDate(plan.endDate) }] : []),
        { label: DOCUMENT_WORDS.created, value: formatDate(plan.createdAt) },
      ],
      top: { kind: "record", practiceName },
    },
    (pdf) => drawSections(pdf, treatmentPlanSections(plan, linked))
  )
}
