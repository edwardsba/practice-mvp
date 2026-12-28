/**
 * Summary lines for scored questionnaires (AT-23, AS-2).
 * They show only what scoring stored: no severity band, cut-off or colour is
 * worked out here. A part that couldn't be scored says "Not scored".
 */

import type { AsrsPartAScore } from "@/lib/assessments/asrs"
import { formatScore } from "@/lib/assessments/format-score"
import type { ResultSummaryLine } from "@/lib/assessments/lramp-summary"
import type { Pcl5StructuredScore } from "@/lib/assessments/pcl5"
import { PD_COMPOSITE_FACETS, type Pid5FbfScores } from "@/lib/assessments/pid5-fbf"
import { parsePsfSeverity } from "@/lib/assessments/psf"
import { PSF_MAX_SCORE } from "@/lib/assessments/score-maximums"

export const NOT_SCORED = "Not scored"

/** The stored result columns a summary may read. */
export type ScoredResultExtras = {
  score?: number | null
  maxScore?: number | null
  severity?: string | null
  functionalImpairment?: string | null
  structuredScore?: unknown
}

type Stored = Record<string, unknown>

function stored(extras: ScoredResultExtras | undefined): Stored | null {
  const value = extras?.structuredScore
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Stored)
    : null
}

function numberOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function part(label: string, value: unknown, max: number, group?: string): ResultSummaryLine {
  const score = numberOf(value)
  return {
    label,
    value: score === null ? NOT_SCORED : formatScore(score, max),
    ...(group ? { group } : {}),
  }
}

/** Total score, Severity, Functional impairment: each only when stored. */
export function totalScoreSummary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const lines: ResultSummaryLine[] = []
  const score = numberOf(extras?.score)
  if (score !== null) {
    lines.push({ label: "Total score", value: formatScore(score, extras?.maxScore) })
  }
  const severity = extras?.severity?.trim()
  if (severity) lines.push({ label: "Severity", value: severity })
  const impairment = extras?.functionalImpairment?.trim()
  if (impairment) lines.push({ label: "Functional impairment", value: impairment })
  return lines
}

export function psfSummary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const parsed = parsePsfSeverity(extras?.severity)
  if (!parsed) return []
  return [
    part("Positive feedback", parsed.positiveFeedback, PSF_MAX_SCORE),
    part("Negative feedback", parsed.negativeFeedback, PSF_MAX_SCORE),
  ]
}

export function dass21Summary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const scores = stored(extras)
  if (!scores) return []
  return [
    part("Depression", scores.depression, 42),
    part("Anxiety", scores.anxiety, 42),
    part("Stress", scores.stress, 42),
  ]
}

/** Level 1 domains in form order. */
const LEVEL1_DOMAINS: ReadonlyArray<readonly [string, string]> = [
  ["depression", "Depression"],
  ["anger", "Anger"],
  ["mania", "Mania"],
  ["anxiety", "Anxiety"],
  ["somatic", "Somatic symptoms"],
  ["suicidal_ideation", "Suicidal ideation"],
  ["psychosis", "Psychosis"],
  ["sleep", "Sleep problems"],
  ["memory", "Memory"],
  ["repetitive_thoughts", "Repetitive thoughts and behaviours"],
  ["dissociation", "Dissociation"],
  ["personality", "Personality functioning"],
  ["substance_use", "Substance use"],
]

export function level1Summary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const scores = stored(extras)
  if (!scores) return []
  return LEVEL1_DOMAINS.map(([key, label]) => part(label, scores[key], 4))
}

export function asrsPartASummary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const scores = stored(extras) as Partial<AsrsPartAScore> | null
  if (!scores) return []
  return [
    part("Answers in the screening range", scores.hitCount, 6),
    {
      label: "Screen",
      value:
        typeof scores.positive === "boolean"
          ? scores.positive
            ? "Positive"
            : "Negative"
          : NOT_SCORED,
    },
  ]
}

export function specificDisorderSelectorSummary(
  extras?: ScoredResultExtras
): ResultSummaryLine[] {
  const scores = stored(extras)
  if (!scores) return []
  const cluster = scores.specific_phobia_cluster_label
  return [
    part("Panic", scores.panic, 4),
    part("Agoraphobia", scores.agoraphobia, 4),
    part("Social anxiety", scores.social_anxiety, 4),
    part("Separation anxiety", scores.separation_anxiety, 4),
    {
      label: "Specific phobia",
      value: typeof cluster === "string" && cluster.trim() ? cluster : NOT_SCORED,
    },
  ]
}

export function substanceUseL2Summary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const scores = stored(extras)
  if (!scores) return []
  return [part("Substances used in the last 2 weeks", scores.endorsedCount, 10)]
}

export function pcl5Summary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const lines = totalScoreSummary(extras)
  const scores = stored(extras) as Partial<Pcl5StructuredScore> | null
  if (!scores) return lines
  const group = "DSM-5 criteria"
  for (const [label, criterion] of [
    ["B", scores.criterionB],
    ["C", scores.criterionC],
    ["D", scores.criterionD],
    ["E", scores.criterionE],
  ] as const) {
    const count = numberOf(criterion?.endorsedCount)
    lines.push({
      label: `Criterion ${label}`,
      value:
        criterion && count !== null
          ? `${criterion.meetsThreshold ? "Met" : "Not met"}, ${count} ${count === 1 ? "item" : "items"}`
          : NOT_SCORED,
      group,
    })
  }
  return lines
}

/** An average shown to one decimal: 1.7 of 3. */
function average(value: unknown): number | null {
  const number = numberOf(value)
  return number === null ? null : Math.round(number * 10) / 10
}

export function pid5Summary(extras?: ScoredResultExtras): ResultSummaryLine[] {
  const scores = stored(extras) as Partial<Pid5FbfScores> | null
  if (!scores) return []
  // A stored object loses its order, so both lists are named here, as scored.
  const domains = PID5_DOMAINS.map((name) =>
    part(name, average(scores.domains?.[name]), 3, "Domains (average)")
  )
  // The stored "elevated" mark is left out until Ben has checked its cut-offs:
  // they look like they were published for averages, not raw sums (RL.1 note).
  const composites = Object.entries(PID5_COMPOSITE_MAX).map(([name, max]) =>
    part(
      name,
      scores.pdComposites?.[name]?.rawScore,
      max,
      "Personality composites (raw score)"
    )
  )
  return [...domains, ...composites]
}

export const PID5_DOMAINS = [
  "Negative Affect",
  "Detachment",
  "Antagonism",
  "Disinhibition",
  "Psychoticism",
] as const

/** The most each composite can reach: 12 for each of its facets. */
export const PID5_COMPOSITE_MAX: Record<string, number> = Object.fromEntries(
  Object.entries(PD_COMPOSITE_FACETS).map(([name, facets]) => [
    name,
    facets.length * 12,
  ])
)

/** The 25 facets, A to Z, for their own folding section. */
export function pid5FacetLines(structuredScore: unknown): ResultSummaryLine[] {
  const scores = stored({ structuredScore }) as Partial<Pid5FbfScores> | null
  return Object.entries(scores?.facets ?? {})
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([name, facet]) => part(name, facet?.averageScore, 3))
}
