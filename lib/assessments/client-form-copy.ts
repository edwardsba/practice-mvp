/**
 * Shared client-facing copy for thank-you screens (CP-5). Pure — no React or
 * database. Form instructions (AT-5) come from assessment_definitions.instructions
 * via the loaders — left out when null. No shared default fallback.
 *
 * The collection notice (PV-9) is a Known gap — wording to be agreed later.
 */

export const CLIENT_THANK_YOU_HEADING = "Thank you"
export const CLIENT_THANK_YOU_LINE_1 = "Your answers have been submitted."
export const CLIENT_THANK_YOU_LINE_2 = "You can close this page now."

/** On the practitioner's own device (CP-14). */
export const CLIENT_THANK_YOU_HAND_BACK = "Please hand the device back."

export type ClientThankYouContent = {
  practiceName: string
  heading: string
  line1: string
  line2: string
}

export function clientThankYouContent(practiceName: string, onTheirDevice = false): ClientThankYouContent {
  return {
    practiceName: practiceName.trim(),
    heading: CLIENT_THANK_YOU_HEADING,
    line1: CLIENT_THANK_YOU_LINE_1,
    line2: onTheirDevice ? CLIENT_THANK_YOU_HAND_BACK : CLIENT_THANK_YOU_LINE_2,
  }
}

/**
 * Trim definition instructions for display. Empty / null → "" (AT-5: left out).
 */
export function clientFormIntro(instructions?: string | null): string {
  return instructions?.trim() ?? ""
}
