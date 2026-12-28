import type { FormAnswers } from "@/lib/assessments/form-rules"
import { stressorsYesItems } from "@/lib/assessments/stressors-summary"
import { formatDate } from "@/lib/dates/format"

export type StressorsSummaryInput = {
  assessmentDate: Date | string
  answers: FormAnswers
}

/**
 * Read-only Stressors summary for the client Progress panel (Round ST.1).
 * Reads the latest STRESSORS assessment result (date and Yes count):
 * - No result yet → "None recorded"
 * - 0 Yes → "{date} · None"
 * - 1 Yes → "{date} · 1 stressor"
 * - N Yes → "{date} · N stressors"
 */
export const STRESSORS_NONE_RECORDED = "None recorded"

export function formatStressorsSummary(
  latest: StressorsSummaryInput | null | undefined
): string {
  if (!latest) return "None recorded"
  const dateLabel = formatDate(latest.assessmentDate)
  const yesCount = stressorsYesItems(latest.answers).length
  if (yesCount === 0) return `${dateLabel} · None`
  return `${dateLabel} · ${yesCount} stressor${yesCount === 1 ? "" : "s"}`
}
