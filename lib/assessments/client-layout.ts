/**
 * Per-assessment layout mode for client forms (CP-2, CP-10).
 * Stored on `assessment_definitions.client_layout` ('paged' | 'one_page').
 */

export const CLIENT_FORM_LAYOUTS = ["paged", "one_page"] as const
export type ClientFormLayout = (typeof CLIENT_FORM_LAYOUTS)[number]

export function parseClientFormLayout(
  value: string | null | undefined
): ClientFormLayout {
  return value === "one_page" ? "one_page" : "paged"
}

export function isOnePageClientLayout(layout: ClientFormLayout): boolean {
  return layout === "one_page"
}
