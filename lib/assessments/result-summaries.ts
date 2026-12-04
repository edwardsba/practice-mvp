/**
 * Tiny registry: assessment code → result summary builder.
 * Shared-form assessments with no entry simply show no summary box.
 */

import {
  asqResultSummary,
  type AsqResultSummaryExtras,
} from "@/lib/assessments/asq-summary"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import {
  lrampResultSummary,
  type ResultSummaryLine as BaseResultSummaryLine,
} from "@/lib/assessments/lramp-summary"
import { mseResultSummary } from "@/lib/assessments/mse-summary"
import {
  stressorsResultSummary,
  type ResultSummaryComparisonTable,
  type StressorsResultSummaryExtras,
} from "@/lib/assessments/stressors-summary"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"

export type { ResultSummaryComparisonTable }

export type ResultSummaryLine = BaseResultSummaryLine & {
  comparisonTable?: ResultSummaryComparisonTable
}

/** Optional stored-result fields some builders (ASQ, STRESSORS) read. */
export type ResultSummaryExtras = AsqResultSummaryExtras &
  StressorsResultSummaryExtras

export type ResultSummaryBuilder = (
  answers: FormAnswers,
  elements: FormElement[],
  extras?: ResultSummaryExtras
) => ResultSummaryLine[]

const REGISTRY: Record<string, ResultSummaryBuilder> = {
  LRAMP: lrampResultSummary,
  ASQ: asqResultSummary,
  mse: mseResultSummary,
  [STRESSORS_ASSESSMENT_CODE]: stressorsResultSummary,
}

export function getResultSummaryBuilder(
  assessmentCode: string
): ResultSummaryBuilder | null {
  return REGISTRY[assessmentCode] ?? null
}
