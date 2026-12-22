/**
 * FD-5 cut-off, in one place. Screens do not count choices themselves.
 * 2–6 real choices: rows. 7 or more, or a list that grows: dropdown.
 * Count real choices only — an empty first option is not a choice.
 */

export const SINGLE_CHOICE_ROW_MAX = 6

export function realChoiceCount(
  options: ReadonlyArray<{ value: string; label?: string }>
): number {
  return options.filter((option) => option.value !== "").length
}

export function singleChoiceUsesDropdown(
  options: ReadonlyArray<{ value: string }>,
  grows = false
): boolean {
  if (grows) return true
  return realChoiceCount(options) > SINGLE_CHOICE_ROW_MAX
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
