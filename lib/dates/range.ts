import { parsePartialDate, type PartialDate } from "@/lib/dates/partial-date"

export const RANGE_END_BEFORE_START = "The end date can't be before the start date."
export const FLEXIBLE_RANGE_END_BEFORE_START = "The end can't be before the start."

/** Blank end means ongoing. The same day is allowed. */
export function isRangeValid(start: string, end: string): boolean {
  const startText = start.trim()
  const endText = end.trim()
  if (!startText || !endText) return true
  return endText >= startText
}

export function rangeError(start: string | null | undefined, end: string | null | undefined): string | null {
  return isRangeValid(start ?? "", end ?? "") ? null : RANGE_END_BEFORE_START
}

export function flexibleRangeError(start: string | null | undefined, end: string | null | undefined): string | null {
  return isFlexibleRangeValid(start ?? "", end ?? "") ? null : FLEXIBLE_RANGE_END_BEFORE_START
}

function compareKnownParts(start: PartialDate, end: PartialDate): number {
  if (start.year == null || end.year == null) return 0
  if (end.year !== start.year) return end.year - start.year
  if (start.month == null || end.month == null) return 0
  if (end.month !== start.month) return end.month - start.month
  if (start.day == null || end.day == null) return 0
  return end.day - start.day
}

/**
 * Compare only the parts both sides have.
 * 2019 against Mar 2019 is fine; 2020 to 2019 is blocked.
 * A blank To means ongoing.
 */
export function isFlexibleRangeValid(start: string, end: string): boolean {
  const startText = start.trim()
  const endText = end.trim()
  if (!startText || !endText) return true
  return compareKnownParts(parsePartialDate(startText), parsePartialDate(endText)) >= 0
}
