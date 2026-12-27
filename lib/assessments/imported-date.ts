/**
 * Pure validation for Imported result date correction (AT-17 / AT-4).
 */

import { todayDateInput } from "@/lib/dates/practice-time"

import { dateCannotBeFuture, importedDateNotSaved, signedOutChangeNotSaved } from "@/lib/ui/message-words"

export const IMPORTED_DATE_SAVE_FAILED_MESSAGE = importedDateNotSaved()

export const IMPORTED_DATE_SIGNED_OUT_MESSAGE = signedOutChangeNotSaved()

/** FM-4 style validation for Date completed. Returns an error message or null. */
export function validateImportedAssessmentDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Enter a valid date."
  }
  if (value > todayDateInput()) {
    return dateCannotBeFuture()
  }
  return null
}
