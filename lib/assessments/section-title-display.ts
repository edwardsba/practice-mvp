/**
 * Display-only section title helpers (AT-10).
 * Never rewrite stored group_label values.
 */

/** Strip a leading letter prefix like "A. " for display (LRAMP). */
const LETTER_PREFIX = /^[A-Z]\.\s+/

export function stripSectionLetterPrefix(groupLabel: string): string {
  const trimmed = groupLabel.trim()
  if (!trimmed) return ""
  return trimmed.replace(LETTER_PREFIX, "")
}
