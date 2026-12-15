/**
 * One name rule for intake professionals (Round IN.2b.11 / IN.2b.12).
 * Pure. Test data only — no client identifiers.
 */

import { PERSON_NAME_TITLES } from "@/lib/client-background/intake-link-match"

export type IntakeProfessionalName = {
  title: string | null
  firstName: string
  lastName: string
  display: string
}

function displayOf(parts: {
  title: string | null
  firstName: string
  lastName: string
}): string {
  return [parts.title, parts.firstName, parts.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ")
}

/**
 * Prefill / legacy split: one word after an optional title → last name only;
 * title-only or blank → both names empty. Never "Unknown".
 */
export function namePartsFromTypedName(typed: string): {
  title: string | null
  firstName: string
  lastName: string
} {
  const parts = typed.trim().split(/\s+/).filter(Boolean)
  let title: string | null = null
  if (
    parts[0] &&
    PERSON_NAME_TITLES.has(parts[0].replace(/\./g, "").toLowerCase())
  ) {
    title = parts.shift() ?? null
  }
  if (parts.length === 0) return { title, firstName: "", lastName: "" }
  if (parts.length === 1) return { title, firstName: "", lastName: parts[0]! }
  return {
    title,
    firstName: parts[0]!,
    lastName: parts.slice(1).join(" "),
  }
}

/**
 * Normalise an intake professional name for link lines, prefill and matching.
 *
 * - Separate fields: pass `lastName` (string, may be empty) when the answer used
 *   first/last (or in_gp_first_name / in_gp_last_name).
 * - Legacy undivided name: omit `lastName` (undefined) and put the whole string
 *   in `firstName` (old person_list or in_gp_name) — applies the one-word rule.
 */
export function intakeProfessionalName(input: {
  firstName?: string | null
  lastName?: string | null
}): IntakeProfessionalName {
  if (input.lastName !== undefined && input.lastName !== null) {
    const firstName = (input.firstName ?? "").trim()
    const lastName = input.lastName.trim()
    const parts = { title: null as string | null, firstName, lastName }
    return { ...parts, display: displayOf(parts) }
  }

  const undivided = (input.firstName ?? "").trim()
  if (!undivided) {
    return { title: null, firstName: "", lastName: "", display: "" }
  }
  const parts = namePartsFromTypedName(undivided)
  return { ...parts, display: displayOf(parts) }
}
