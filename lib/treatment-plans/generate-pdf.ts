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

/** What the plan shows that lives elsewhere: medication supervision and the crisis plan. */
export type TreatmentPlanLinked = {
  medicationLine: string
  crisisPlan: { crisisPlanId: string; versionNumber: number; dateOfPlan: string } | null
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
      draft,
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
      pdf.text(linked.medicationLine)
      pdf.subheading("Crisis plan")
      if (linked.crisisPlan) {
        pdf.text(
          [`Version ${linked.crisisPlan.versionNumber}`, formatDate(linked.crisisPlan.dateOfPlan)]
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
