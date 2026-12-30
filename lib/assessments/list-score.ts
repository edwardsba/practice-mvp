type ListedResult = { assessmentCode: string; score: number | null; scoreLabel: string | null }

/** What the Score column says, or null. */
export function listScore(result: ListedResult): string | null {
  if (result.assessmentCode === "BACKGROUND_SR") return null
  if (result.scoreLabel) return result.scoreLabel
  if (result.score === null) return null
  return result.assessmentCode === "PSF" && result.score > 0 ? `+${result.score}` : String(result.score)
}
