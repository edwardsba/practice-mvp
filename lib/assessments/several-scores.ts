import { resultSummaryLines } from "@/lib/assessments/result-summaries"

/** More scores than this and a list says how many there are, not each one (LS-9). */
const SHOWN = 3

/**
 * LS-9: a result's scores on one line of a list, for an assessment with no single total:
 * "Depression 14 · Anxiety 14 · Stress 14", or "13 scores". Null when it has none.
 */
export function severalScores(assessmentCode: string, structuredScore: unknown): string | null {
  if (structuredScore == null) return null
  const scores = resultSummaryLines(assessmentCode, {}, [], { structuredScore }).flatMap((line) => {
    const score = /^(-?\d+(?:\.\d+)?) \/ \d/.exec(line.value ?? "")?.[1]
    return score === undefined ? [] : [`${line.label} ${score}`]
  })
  if (scores.length === 0) return null
  return scores.length > SHOWN ? `${scores.length} scores` : scores.join(" · ")
}
