/**
 * Shared client-facing copy for thank-you screens (CP-5) and the collection
 * notice (PV-9). Pure — no React or database.
 *
 * Form instructions (AT-5) come from assessment_definitions.instructions via
 * the loaders — left out when null. No shared default fallback.
 */

export const CLIENT_THANK_YOU_HEADING = "Thank you"
export const CLIENT_THANK_YOU_LINE_1 = "Your answers have been submitted."
export const CLIENT_THANK_YOU_LINE_2 = "You can close this page now."

export const CLIENT_COLLECTION_NOTICE =
  "We ask these questions to understand your background and plan your care. Only your psychologist's practice can see your answers. Nothing is sent until you press Submit."

export type ClientThankYouContent = {
  practiceName: string
  heading: string
  line1: string
  line2: string
}

export function clientThankYouContent(practiceName: string): ClientThankYouContent {
  return {
    practiceName: practiceName.trim(),
    heading: CLIENT_THANK_YOU_HEADING,
    line1: CLIENT_THANK_YOU_LINE_1,
    line2: CLIENT_THANK_YOU_LINE_2,
  }
}

/**
 * Trim definition instructions for display. Empty / null → "" (AT-5: left out).
 */
export function clientFormIntro(instructions?: string | null): string {
  return instructions?.trim() ?? ""
}
