/**
 * Pure validation for Imported result date correction (AT-17 / AT-4).
 */

import { todayDateInput } from "@/lib/dates/practice-time"

export const IMPORTED_DATE_SAVE_FAILED_MESSAGE =
  "Your change wasn't saved. Check your connection and try again."

export const IMPORTED_DATE_SIGNED_OUT_MESSAGE =
  "You've been signed out. Sign in again; your change wasn't saved."

/** FM-4 style validation for Date completed. Returns an error message or null. */
export function validateImportedAssessmentDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Enter a valid date."
  }
  if (value > todayDateInput()) {
    return "The date can't be in the future."
  }
  return null
}
