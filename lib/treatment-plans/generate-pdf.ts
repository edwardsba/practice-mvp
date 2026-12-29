import {
  ONGOING_ASSESSMENT_OPTIONS,
  SUPPORT_SERVICES_OPTIONS,
  TREATMENT_MODALITY_OPTIONS,
  TREATMENT_MODEL_OPTIONS,
  TREATMENT_SUMMARY_ITEMS,
  optionLabel,
} from "@/lib/treatment-plans/fields"
import type { TreatmentPlanRow } from "@/lib/treatment-plans/types"
import { sortAttemptsChronologically } from "@/lib/treatment-plans/format-attempt-date"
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
import { formatDate, formatFlexibleDateParts } from "@/lib/dates/format"
import { makePdf } from "@/lib/pdf/pdf-document"
import { loadPracticeName } from "@/lib/practice/practice-name"

export type TreatmentPlanPdfClient = {
  firstName: string
  lastName: string
  dateOfBirth: string | null
}

function multiSectionLabels(
  options: { key: string; label: string }[],
  section: { selected: string[]; other: string[] } | null
): string[] {
  if (!section) return []
  return [
    ...section.selected.map((key) => optionLabel(options, key)),
    ...section.other,
  ]
}

export async function generateTreatmentPlanPdf(
  plan: TreatmentPlanRow,
  client: TreatmentPlanPdfClient
): Promise<Buffer> {
  const [practiceName, crisisPlanSummary, medication] = await Promise.all([
    loadPracticeName(plan.practiceId),
    loadActiveCrisisPlanSummary(plan.clientId, plan.practiceId),
    plan.medicationSupervisionJson
      ? Promise.resolve(null)
      : loadMedicationSupervisionForClient(plan.clientId, plan.practiceId),
  ])
  const supervisingProfessionals =
    !plan.medicationSupervisionJson && medication
      ? await loadProfessionalsByIds(
          plan.practiceId,
          medication.supervisingProfessionalId
            ? [medication.supervisingProfessionalId]
            : []
        )
      : []
  const medicationSupervision =
    plan.medicationSupervisionJson ??
    medicationSupervisionForTreatmentPlan(medication, supervisingProfessionals)
  const medicationSupervisedLine =
    formatTreatmentPlanMedicationLine(medicationSupervision)

  const ongoing = plan.ongoingAssessmentsJson ?? {
    phq9: false,
    gad7: false,
    assist: false,
  }
  const suicideAttempts = sortAttemptsChronologically(
    plan.suicideAttemptsJson?.items ?? []
  )
  const supportServices = SUPPORT_SERVICES_OPTIONS.filter((option) =>
    plan.supportServicesJson?.selected.includes(option.key)
  )

  return makePdf(
    {
      title: "Treatment Plan",
      clientName: clientNameOnRecord({ firstName: client.firstName, lastName: client.lastName }),
      dateOfBirth: client.dateOfBirth,
      details: [
        { label: "Version", value: String(plan.versionNumber) },
        { label: "Start date", value: formatDate(plan.startDate) },
        ...(plan.endDate ? [{ label: "End date", value: formatDate(plan.endDate) }] : []),
        { label: "Created", value: formatDate(plan.createdAt) },
      ],
      top: { kind: "record", practiceName },
    },
    (pdf) => {
      pdf.heading("Diagnosis")
      pdf.text(plan.diagnosis?.trim())
      pdf.detail("Report date", formatDate(plan.diagnosisReportDate))

      pdf.heading("Therapeutic target")
      pdf.text(plan.therapeuticTarget?.trim())

      pdf.heading("SMART Goals")
      pdf.list(plan.smartGoalsJson?.items ?? [])

      pdf.heading("Treatment modalities")
      pdf.list(multiSectionLabels(TREATMENT_MODALITY_OPTIONS, plan.treatmentModalitiesJson))

      pdf.heading("Treatment Model")
      pdf.text(
        plan.treatmentModelJson?.selected
          ? optionLabel(TREATMENT_MODEL_OPTIONS, plan.treatmentModelJson.selected)
          : null
      )

      pdf.heading("Ongoing assessment tools")
      pdf.list(
        ONGOING_ASSESSMENT_OPTIONS.filter(
          (option) => ongoing[option.key as keyof typeof ongoing]
        ).map((option) => option.label)
      )

      pdf.heading("Risk")
      pdf.subheading("Suicide attempt history (lifetime)")
      pdf.list(
        suicideAttempts.map((attempt) =>
          attempt.notes
            ? `${formatFlexibleDateParts(attempt)} — ${attempt.notes}`
            : formatFlexibleDateParts(attempt)
        ),
        "No suicide attempts recorded"
      )
      pdf.subheading("Medication supervision")
      pdf.text(medicationSupervisedLine)
      pdf.subheading("Crisis plan")
      if (crisisPlanSummary) {
        pdf.text(
          [`Version ${crisisPlanSummary.versionNumber}`, formatDate(crisisPlanSummary.dateOfPlan)]
            .filter(Boolean)
            .join(" — ")
        )
      } else {
        pdf.nothing("No current crisis plan")
      }

      pdf.heading("Other Support Services")
      pdf.list([
        ...supportServices.map((option) =>
          option.sublines ? { text: option.label, under: [...option.sublines] } : option.label
        ),
        ...(plan.supportServicesJson?.other ?? []),
      ])

      pdf.heading("Treatment Summary")
      pdf.list(TREATMENT_SUMMARY_ITEMS)
    }
  )
}
