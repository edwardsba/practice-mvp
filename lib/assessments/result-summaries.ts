/**
 * The one registry: assessment code → what its result shows (AS-2, AT-23).
 * The results page asks here and never looks at a code itself.
 * Nothing to summarise means no Summary card.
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
import {
  GAD7_IMPAIRMENT_ELEMENT_KEY,
  PHQ9_IMPAIRMENT_ELEMENT_KEY,
} from "@/lib/assessments/impairment-keys"
import { mseResultSummary } from "@/lib/assessments/mse-summary"
import {
  asrsPartASummary,
  dass21Summary,
  level1Summary,
  pcl5Summary,
  pid5FacetLines,
  pid5Summary,
  psfSummary,
  specificDisorderSelectorSummary,
  substanceUseL2Summary,
  totalScoreSummary,
  type ScoredResultExtras,
} from "@/lib/assessments/scored-summaries"
import {
  stressorsResultSummary,
  type ResultSummaryComparisonTable,
  type StressorsResultSummaryExtras,
} from "@/lib/assessments/stressors-summary"
import {
  storedRow,
  storedSection,
  type AnswerSection,
} from "@/lib/assessments/answer-rows"
import {
  sageSrBackgroundSections,
  sageSrCoreSections,
  sageSrCoreSummary,
  sageSrPersonalitySections,
  sageSrPersonalitySummary,
} from "@/lib/sage-sr/result-content"
import { netscidSections, netscidSummary } from "@/lib/netscid/result-content"
import type { SageSrPersonalityDisorderScore } from "@/lib/sage-sr/score-personality-criteria"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"

export type { ResultSummaryComparisonTable }

export type ResultSummaryLine = BaseResultSummaryLine & {
  comparisonTable?: ResultSummaryComparisonTable
}

/** The stored-result fields builders read. */
export type ResultSummaryExtras = AsqResultSummaryExtras &
  StressorsResultSummaryExtras &
  ScoredResultExtras & {
    /** False for assessments that aren't scored, which have no total. */
    scoringEnabled?: boolean
    /** Personality criteria, worked out from the stored answers. */
    criteriaScores?: readonly SageSrPersonalityDisorderScore[]
  }

export type ResultSummaryBuilder = (
  answers: FormAnswers,
  elements: FormElement[],
  extras?: ResultSummaryExtras
) => ResultSummaryLine[]

/** What one result shows. */
type ResultContentEntry = {
  summary?: ResultSummaryBuilder
  /** Sections built from the stored scores. They come before the answers. */
  sections?: (structuredScore: unknown) => AnswerSection[]
  /** What the summary needs beyond the stored result. The loader fetches it. */
  needs?: ResultNeed
  /** Imported ones only: who completed it. Nobody fills it in here, so its tool decides. */
  importedFrom?: "client" | "practitioner"
}

export type ResultNeed =
  | { kind: "functionalImpairment"; elementKey: string }
  | { kind: "stressorsHistory" }
  | { kind: "personalityCriteria" }

const scored =
  (build: (extras?: ScoredResultExtras) => ResultSummaryLine[]): ResultSummaryBuilder =>
  (_answers, _elements, extras) =>
    build(extras)

/** The interview and the personality interview show the same way. */
const NETSCID_ENTRY: ResultContentEntry = {
  summary: (_answers, _elements, extras) => netscidSummary(extras?.structuredScore),
  sections: netscidSections,
  importedFrom: "practitioner",
}

const REGISTRY: Record<string, ResultContentEntry> = {
  LRAMP: { summary: lrampResultSummary },
  ASQ: { summary: asqResultSummary },
  mse: { summary: mseResultSummary },
  [STRESSORS_ASSESSMENT_CODE]: {
    summary: stressorsResultSummary,
    needs: { kind: "stressorsHistory" },
  },
  PHQ9: { needs: { kind: "functionalImpairment", elementKey: PHQ9_IMPAIRMENT_ELEMENT_KEY } },
  GAD7: { needs: { kind: "functionalImpairment", elementKey: GAD7_IMPAIRMENT_ELEMENT_KEY } },
  // Each target has its own rating, so there is no total whatever the settings say.
  BTP: { summary: () => [] },
  PSF: { summary: scored(psfSummary) },
  DASS21: { summary: scored(dass21Summary) },
  LEVEL1_XC: { summary: scored(level1Summary) },
  ASRS_PART_A: { summary: scored(asrsPartASummary) },
  SPECIFIC_DISORDER_SELECTOR: { summary: scored(specificDisorderSelectorSummary) },
  SUBSTANCE_USE_L2: { summary: scored(substanceUseL2Summary) },
  PCL5: { summary: scored(pcl5Summary) },
  PID5_FBF: { summary: scored(pid5Summary), sections: pid5FacetSections },
  SAGE_SR_CORE: {
    summary: (_answers, _elements, extras) => sageSrCoreSummary(extras?.structuredScore),
    sections: sageSrCoreSections,
    importedFrom: "client",
  },
  SAGE_SR_PERSONALITY: {
    summary: (_answers, _elements, extras) =>
      sageSrPersonalitySummary(extras?.criteriaScores ?? [], extras?.structuredScore),
    sections: sageSrPersonalitySections,
    importedFrom: "client",
    needs: { kind: "personalityCriteria" },
  },
  SAGE_SR_BACKGROUND: { sections: sageSrBackgroundSections, importedFrom: "client" },
  NETSCID5: NETSCID_ENTRY,
  NETSCID5_PD: NETSCID_ENTRY,
}

function pid5FacetSections(structuredScore: unknown): AnswerSection[] {
  const lines = pid5FacetLines(structuredScore)
  if (lines.length === 0) return []
  return [
    storedSection(
      "Facets (average)",
      lines.map((line) => storedRow(line.label, line.value)),
      { startClosed: true }
    ),
  ]
}

/** The assessment's own builder, or null when it has none. */
export function getResultSummaryBuilder(
  assessmentCode: string
): ResultSummaryBuilder | null {
  return REGISTRY[assessmentCode]?.summary ?? null
}

/** Who completed an imported result. Null when it was filled in here. */
export function importedCompletedBy(assessmentCode: string): "client" | "practitioner" | null {
  return REGISTRY[assessmentCode]?.importedFrom ?? null
}

export function resultNeed(assessmentCode: string): ResultNeed | null {
  return REGISTRY[assessmentCode]?.needs ?? null
}

/** The Summary lines for one result. Empty means no Summary card. */
export function resultSummaryLines(
  assessmentCode: string,
  answers: FormAnswers,
  elements: FormElement[],
  extras: ResultSummaryExtras
): ResultSummaryLine[] {
  const own = getResultSummaryBuilder(assessmentCode)
  if (own) return own(answers, elements, extras)
  return extras.scoringEnabled ? totalScoreSummary(extras) : []
}

/** Sections built from the stored scores: PID-5 facets, SAGE-SR reports. */
export function storedResultSections(
  assessmentCode: string,
  structuredScore: unknown
): AnswerSection[] {
  return REGISTRY[assessmentCode]?.sections?.(structuredScore) ?? []
}
