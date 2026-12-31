type ListedResult = { assessmentCode: string; score: number | null; scoreLabel: string | null }

/** What the Score column says, or null. */
export function listScore(result: ListedResult): string | null {
  if (result.assessmentCode === "BACKGROUND_SR") return null
  if (result.scoreLabel) return result.scoreLabel
  // It has no total: the stored 0 is not a score.
  if (result.score === null || result.assessmentCode === "BTP") return null
  return result.assessmentCode === "PSF" && result.score > 0 ? `+${result.score}` : String(result.score)
}
