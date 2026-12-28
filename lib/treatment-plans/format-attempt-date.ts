import type { SuicideAttemptRecord } from "./types"

export function sortAttemptsChronologically(
  attempts: SuicideAttemptRecord[]
): SuicideAttemptRecord[] {
  return [...attempts].sort((a, b) => {
    const aKey = a.year * 10000 + (a.month ?? 1) * 100 + (a.day ?? 1)
    const bKey = b.year * 10000 + (b.month ?? 1) * 100 + (b.day ?? 1)
    return aKey - bKey
  })
}
