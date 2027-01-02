/**
 * What an imported SAGE-SR report shows on its results page (AT-23), as plain
 * data for the shared Summary and sections. Reads the stored report only.
 * Either companion PDF may be missing: whatever is there is shown.
 */

import {
  ANSWERS_SECTION_TITLE,
  storedRow,
  storedSection,
  type AnswerRow,
  type AnswerSection,
} from "@/lib/assessments/answer-rows"
import type { ResultSummaryLine } from "@/lib/assessments/lramp-summary"
import type {
  SageSrCoreStoredClinicianData,
  SageSrPersonalityStoredData,
  SageSrPersonalityStoredTrait,
} from "@/lib/sage-sr/import-sage-sr-report"
import type { SageSrBackgroundParsedResult } from "@/lib/sage-sr/parse-background"
import type { SageSrItemResponsePair } from "@/lib/sage-sr/parse-item-response-table"
import type { SageSrPersonalityDisorderScore } from "@/lib/sage-sr/score-personality-criteria"

type StoredReport<Interpreted, Key extends string> = {
  [K in Key]?: Interpreted
} & { response?: { responses?: SageSrItemResponsePair[] } }

type StoredCore = StoredReport<SageSrCoreStoredClinicianData, "clinician">
type StoredBackground = StoredReport<SageSrBackgroundParsedResult, "interpreted">
type StoredPersonality = StoredReport<SageSrPersonalityStoredData, "interpreted">

const NEEDS_DECISION = "Needs a clinical decision"
/** Under every result that shows codes. */
export const CODES_NOTE =
  "Codes are ICD-10 and a starting point only. The diagnosis is yours to make."
const CRITERIA_NOTE =
  "Worked out from every answer in the Response Report, not only the items the SAGE-SR report shows, so a disorder can meet the threshold without being a trait of concern. This is not a diagnosis: only a licensed clinician can make one."

export function icd10(code: string | null | undefined): string {
  return code?.trim() ? code : NEEDS_DECISION
}

/** "6 of 9 met, needs 5". The one wording for a count of criteria. */
export function criteriaCountWords(count: { met: number; total: number; needed: number }): string {
  return `${count.met} of ${count.total} met, needs ${count.needed}`
}

/** The raw answers stored with a report. */
export function sageSrResponses(stored: unknown): SageSrItemResponsePair[] {
  return (stored as StoredCore | null)?.response?.responses ?? []
}

function answersSection(stored: unknown): AnswerSection[] {
  const responses = sageSrResponses(stored)
  if (responses.length === 0) return []
  return [
    storedSection(
      ANSWERS_SECTION_TITLE,
      responses.map((row) => storedRow(row.item, row.response)),
      { startClosed: true }
    ),
  ]
}

export function sageSrCoreSummary(stored: unknown): ResultSummaryLine[] {
  const clinician = (stored as StoredCore | null)?.clinician
  if (!clinician) return []
  const lines: ResultSummaryLine[] = []

  if (clinician.alerts.length > 0) {
    lines.push({
      label: "Alerts",
      value: clinician.alerts.join(", "),
      alerts: clinician.alerts,
    })
  }
  for (const diagnosis of clinician.highConcernDiagnoses) {
    lines.push({
      label: diagnosis.label,
      value: icd10(diagnosis.icd10Code),
      group: "High concern",
    })
  }
  for (const entry of clinician.furtherEvaluationSymptomsByDiagnosis) {
    lines.push({
      label: entry.diagnosis,
      value: icd10(entry.icd10Code),
      group: "Medium concern",
    })
  }

  const { reliabilityItemsCorrect, durationMinutes, itemsSkipped } = clinician.metrics
  for (const [label, value] of [
    ["Reliability items correct", reliabilityItemsCorrect],
    ["Duration", durationMinutes == null ? null : `${durationMinutes} min`],
    ["Items skipped", itemsSkipped],
  ] as const) {
    lines.push({ label, value: value ?? "", group: "Completion" })
  }

  lines.push({ label: "", value: CODES_NOTE, note: true })
  return lines
}

export function sageSrCoreSections(stored: unknown): AnswerSection[] {
  const clinician = (stored as StoredCore | null)?.clinician
  const sections: AnswerSection[] = []
  if (clinician && clinician.endorsedSymptomsByDiagnosis.length > 0) {
    sections.push(
      storedSection(
        "Symptoms by diagnosis",
        clinician.endorsedSymptomsByDiagnosis.map((entry) =>
          storedRow(entry.diagnosis, entry.symptoms)
        ),
        { startClosed: true }
      )
    )
  }
  if (clinician && clinician.absentOrMinimalDiagnoses.length > 0) {
    sections.push(
      storedSection(
        "Low or no concern",
        clinician.absentOrMinimalDiagnoses.map((entry) =>
          storedRow(entry.label, icd10(entry.icd10Code))
        ),
        { startClosed: true }
      )
    )
  }
  return [...sections, ...answersSection(stored)]
}

export function sageSrBackgroundSections(stored: unknown): AnswerSection[] {
  const topics = (stored as StoredBackground | null)?.interpreted?.sections ?? []
  const information =
    topics.length > 0
      ? [
          storedSection(
            "Background information",
            topics.map((topic) =>
              storedRow(
                topic.section,
                topic.lines.length > 0 ? topic.lines : "None reported"
              )
            )
          ),
        ]
      : []
  return [...information, ...answersSection(stored)]
}

/** Needs the criteria worked out from the answers, which reads the reference table. */
export function sageSrPersonalitySummary(
  scores: readonly SageSrPersonalityDisorderScore[],
  stored: unknown
): ResultSummaryLine[] {
  const traits = (stored as StoredPersonality | null)?.interpreted?.traits ?? []
  // The codes are on the trait cards, so their caution shows even with no answers to score.
  const codes: ResultSummaryLine[] =
    traits.length > 0 ? [{ label: "", value: CODES_NOTE, note: true }] : []
  if (scores.length === 0) return codes
  const line = (score: SageSrPersonalityDisorderScore): ResultSummaryLine => ({
    label: score.disorder,
    value: criteriaCountWords({
      met: score.criteriaMet,
      total: score.totalCriteria,
      needed: score.thresholdRequired,
    }),
    group: score.meetsThreshold
      ? "Meets the DSM-5-TR threshold"
      : "Below the threshold",
  })
  return [
    ...scores.filter((score) => score.meetsThreshold).map(line),
    ...scores.filter((score) => !score.meetsThreshold).map(line),
    { label: "", value: CRITERIA_NOTE, note: true },
    ...codes,
  ]
}

function traitSection(trait: SageSrPersonalityStoredTrait): AnswerSection {
  const rows: AnswerRow[] = [storedRow("ICD-10 code", icd10(trait.icd10Code))]
  for (const item of trait.items) {
    rows.push(storedRow(item.item, item.response))
    if (item.beforeAge21) rows.push(storedRow("Before age 21", "Yes", { depth: 1 }))
  }
  return storedSection(`${trait.trait}, ${trait.concernTier} concern`, rows, {
    startClosed: true,
  })
}

export function sageSrPersonalitySections(stored: unknown): AnswerSection[] {
  const traits = (stored as StoredPersonality | null)?.interpreted?.traits ?? []
  return [
    ...traits.filter((trait) => trait.concernTier === "high"),
    ...traits.filter((trait) => trait.concernTier === "medium"),
  ]
    .map(traitSection)
    .concat(answersSection(stored))
}
