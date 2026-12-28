/**
 * One way to write a score and its maximum (AS-11): "14 / 27".
 * Pages, tables, documents and PDFs all use it.
 */
export function formatScore(
  score: number | null | undefined,
  maxScore?: number | null
): string {
  if (score == null || Number.isNaN(score)) return "—"
  return maxScore == null || Number.isNaN(maxScore)
    ? String(score)
    : `${score} / ${maxScore}`
}
