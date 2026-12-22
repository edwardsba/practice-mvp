/**
 * FD-5: what the list is decides rows or dropdown, never how many choices it has.
 * A fixed set of answers is always rows. A list that grows is a dropdown.
 */

export function singleChoiceUsesDropdown(grows = false): boolean {
  return grows
}

/**
 * FD-7: an unanswered dropdown shows Select….
 * A required dropdown that already has an answer does not offer empty again.
 * An option list that already has its own empty choice does not get a second one.
 */
export function singleChoiceDropdownShowsEmpty(
  current: string,
  required: boolean | undefined,
  hasEmptyChoice: boolean
): boolean {
  if (hasEmptyChoice) return false
  if (!current) return true
  return !required
}

/** True when a number step can include a fractional part (cents, etc.). */
export function stepAllowsDecimals(step?: number | string | null): boolean {
  if (step == null || step === "") return false
  if (step === "any") return true
  const numeric = typeof step === "number" ? step : Number(step)
  if (!Number.isFinite(numeric)) return false
  return !Number.isInteger(numeric)
}
