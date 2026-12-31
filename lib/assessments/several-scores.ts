import { formatScore } from "@/lib/assessments/format-score"
import { resultSummaryLines } from "@/lib/assessments/result-summaries"
import { BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"

/** One score of a result that has several: "Depression", "14 / 42". */
export type ResultPart = { label: string; value: string }

/** More scores than this and a list's one line says how many there are (LS-9). */
const ON_ONE_LINE = 3
/** More than this and a card does too. The result itself is a tap away (LS-11). */
const IN_A_CARD = 10

/** The scores of an assessment with no single total, from its results page's own summary. */
export function resultParts(assessmentCode: string, structuredScore: unknown): ResultPart[] {
  if (structuredScore == null) return []
  return resultSummaryLines(assessmentCode, {}, [], { structuredScore }).flatMap((line) =>
    line.label && line.value && /^-?\d+(\.\d+)? \/ \d/.test(line.value) ? [{ label: line.label, value: line.value }] : []
  )
}

/** A BTP's scores: one for each of the client's targets. */
export function targetParts(targets: readonly { target: string; score: number; ratingLabel?: string }[]): ResultPart[] {
  return targets.map((row) => ({
    label: row.target,
    value: [formatScore(row.score, BTP_MAX_SCORE), row.ratingLabel].filter(Boolean).join(" · "),
  }))
}

const scoreOf = (part: ResultPart) => part.value.split(" / ")[0]

/**
 * LS-9: the short version, one line for a list, so the row is the same size as every other:
 * "Depression 14 · Anxiety 14 · Stress 14", or "13 scores". Null when it has none.
 */
export function severalScores(parts: readonly ResultPart[]): string | null {
  if (parts.length === 0) return null
  if (parts.length > ON_ONE_LINE) return `${parts.length} scores`
  return parts.map((part) => `${part.label} ${scoreOf(part)}`).join(" · ")
}

/** The short version for a BTP, whose targets are whole sentences: "3 targets: 4, 3, 1". */
export function severalTargets(parts: readonly ResultPart[]): string | null {
  if (parts.length === 0) return null
  const many = `${parts.length} ${parts.length === 1 ? "target" : "targets"}`
  return parts.length > ON_ONE_LINE ? many : `${many}: ${parts.map(scoreOf).join(", ")}`
}

/** LS-11: the full version, for a card's lines. Too many for a card, and the short version does. */
export function partsInCard(parts: readonly ResultPart[]): readonly ResultPart[] {
  return parts.length > IN_A_CARD ? [] : parts
}
