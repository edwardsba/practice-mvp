import { CRISIS_PLAN_LINE, crisisPlanLine } from "@/lib/crisis-plans/sections"
import { formatDate, formatFlexibleDateParts } from "@/lib/dates/format"
import { chosenWords, type DocumentSection } from "@/lib/documents/sections"
import {
  ONGOING_ASSESSMENT_OPTIONS,
  SUPPORT_SERVICES_OPTIONS,
  TREATMENT_MODALITY_OPTIONS,
  TREATMENT_MODEL_OPTIONS,
  TREATMENT_SUMMARY_ITEMS,
  optionLabel,
} from "@/lib/treatment-plans/fields"
import { sortAttemptsChronologically } from "@/lib/treatment-plans/format-attempt-date"
import type { TreatmentPlanRow } from "@/lib/treatment-plans/types"

/** Every heading and label of a treatment plan: its form, its page and its PDF (DP-13). */
export const TREATMENT_PLAN_WORDS = {
  document: "Treatment plan",
  details: "Treatment plan details",
  startDate: "Start date",
  endDate: "End date",
  diagnosis: "Diagnosis",
  diagnosisReportDate: "Report date",
  targetAndGoals: "Therapeutic target and goals",
  target: "Therapeutic target",
  goals: "SMART goals",
  modalities: "Treatment modalities",
  model: "Treatment model",
  tools: "Ongoing assessment tools",
  risk: "Risk",
  attempts: "Suicide attempt history (lifetime)",
  noAttempts: "No suicide attempts recorded",
  medication: "Medication supervision",
  support: "Other support services",
  summary: "Treatment summary",
} as const

/** What the plan shows that lives elsewhere: medication supervision and the crisis plan. */
export type TreatmentPlanLinked = {
  medicationLine: string
  crisisPlan: { crisisPlanId: string; versionNumber: number; dateOfPlan: string } | null
}

export function treatmentPlanSections(
  plan: TreatmentPlanRow,
  linked: TreatmentPlanLinked
): DocumentSection[] {
  const words = TREATMENT_PLAN_WORDS
  const ongoing = plan.ongoingAssessmentsJson
  const model = plan.treatmentModelJson?.selected
  const support = plan.supportServicesJson
  return [
    {
      title: words.diagnosis,
      blocks: [
        { kind: "text", value: plan.diagnosis },
        {
          kind: "detail",
          label: words.diagnosisReportDate,
          value: formatDate(plan.diagnosisReportDate),
        },
      ],
    },
    {
      title: words.targetAndGoals,
      blocks: [
        { kind: "text", label: words.target, value: plan.therapeuticTarget },
        { kind: "list", label: words.goals, items: plan.smartGoalsJson?.items ?? [] },
      ],
    },
    {
      title: words.modalities,
      blocks: [
        {
          kind: "list",
          items: chosenWords(TREATMENT_MODALITY_OPTIONS, plan.treatmentModalitiesJson),
        },
      ],
    },
    {
      title: words.model,
      blocks: [{ kind: "text", value: model ? optionLabel(TREATMENT_MODEL_OPTIONS, model) : null }],
    },
    {
      title: words.tools,
      blocks: [
        {
          kind: "list",
          items: ONGOING_ASSESSMENT_OPTIONS.filter(
            (option) => ongoing?.[option.key as keyof typeof ongoing]
          ).map((option) => option.label),
        },
      ],
    },
    {
      title: words.risk,
      blocks: [
        {
          kind: "list",
          label: words.attempts,
          // Ben, 30 Dec 2026: the notes stay in the plan and its PDF. The form says so.
          items: sortAttemptsChronologically(plan.suicideAttemptsJson?.items ?? []).map((attempt) =>
            [formatFlexibleDateParts(attempt), attempt.notes].filter(Boolean).join(" — ")
          ),
          empty: words.noAttempts,
        },
        { kind: "detail", label: words.medication, value: linked.medicationLine },
        {
          kind: "detail",
          label: CRISIS_PLAN_LINE.label,
          value: crisisPlanLine(linked.crisisPlan),
          empty: CRISIS_PLAN_LINE.empty,
          href: linked.crisisPlan
            ? `/clients/${plan.clientId}/crisis-plan/${linked.crisisPlan.crisisPlanId}`
            : undefined,
        },
      ],
    },
    {
      title: words.support,
      blocks: [
        {
          kind: "list",
          items: [
            ...SUPPORT_SERVICES_OPTIONS.filter((option) =>
              support?.selected.includes(option.key)
            ).map((option) =>
              option.sublines ? { text: option.label, under: [...option.sublines] } : option.label
            ),
            ...(support?.other ?? []),
          ],
        },
      ],
    },
    { title: words.summary, blocks: [{ kind: "list", items: TREATMENT_SUMMARY_ITEMS }] },
  ]
}
