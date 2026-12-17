/**
 * Match score for linking a name the client typed on the intake (Round IN.2b).
 * Pure. Case-insensitive; titles such as "Dr" are ignored; last name weighs most.
 */

/** Shared title tokens for intake name parsing and match scoring. */
export const PERSON_NAME_TITLES = new Set([
  "dr",
  "mr",
  "mrs",
  "ms",
  "miss",
  "prof",
  "professor",
])

export const PROFESSIONAL_BEST_MATCH_THRESHOLD = 80
export const ORGANISATION_BEST_MATCH_THRESHOLD = 60

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && !PERSON_NAME_TITLES.has(token))
}

export function scoreProfessionalMatch(
  typedName: string,
  typedClinic: string,
  candidate: {
    firstName: string
    lastName: string
    organisation?: string | null
  }
): number {
  const typed = tokens(typedName)
  const last = candidate.lastName.trim().toLowerCase()
  const first = candidate.firstName.trim().toLowerCase()
  let score = 0
  if (last && typed.includes(last)) score += 100
  else if (
    last &&
    typed.some((token) => token.length >= 2 && (last.startsWith(token) || token.startsWith(last)))
  ) {
    score += 40
  }
  if (first && typed.includes(first)) score += 20
  const clinicWords = tokens(typedClinic)
  const orgWords = tokens(candidate.organisation ?? "")
  for (const word of clinicWords) {
    if (word.length >= 2 && orgWords.includes(word)) score += 8
  }
  return score
}

export function scoreOrganisationMatch(typed: string, candidateName: string): number {
  const wanted = tokens(typed)
  const have = tokens(candidateName)
  if (wanted.length === 0 || have.length === 0) return 0
  const wantedText = wanted.join(" ")
  const haveText = have.join(" ")
  if (wantedText === haveText) return 100
  let score = 0
  for (const word of wanted) {
    if (have.includes(word)) score += 30
  }
  if (haveText.includes(wantedText) || wantedText.includes(haveText)) score += 40
  return score
}

export function rankByScore<T>(
  rows: readonly T[],
  scoreOf: (row: T) => number
): Array<T & { score: number; bestMatch: boolean }> {
  const ranked = rows
    .map((row) => ({ ...row, score: scoreOf(row), bestMatch: false }))
    .sort((a, b) => b.score - a.score)
  const top = ranked[0]
  if (top && top.score >= PROFESSIONAL_BEST_MATCH_THRESHOLD) {
    top.bestMatch = true
  }
  return ranked
}

/**
 * Split a typed display name for matching only.
 * Prefer `intakeProfessionalName` when saving or prefilling a record (IN.2b.11 / IN.2b.12).
 */
export function splitTypedPersonName(typed: string): {
  firstName: string
  lastName: string
  title: string | null
} {
  const parts = typed.trim().split(/\s+/).filter(Boolean)
  let title: string | null = null
  if (
    parts[0] &&
    PERSON_NAME_TITLES.has(parts[0].replace(/\./g, "").toLowerCase())
  ) {
    title = parts.shift() ?? null
  }
  if (parts.length === 0) {
    return {
      firstName: typed.trim() || "Unknown",
      lastName: typed.trim() || "Unknown",
      title,
    }
  }
  if (parts.length === 1) return { firstName: parts[0]!, lastName: parts[0]!, title }
  return { firstName: parts[0]!, lastName: parts.slice(1).join(" "), title }
}
