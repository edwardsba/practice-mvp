/**
 * Primary submit button label for client multi-step links (AT-16).
 * When another step follows in the same link, the last button reads "Next Page →".
 */
export function clientPrimarySubmitLabel(hasLaterStep: boolean): string {
  return hasLaterStep ? "Next Page →" : "Submit"
}
