/**
 * Pure rules for Edit on results pages (AT-25).
 */

export type ResultCompletedBy = "client" | "practitioner"

/**
 * Whether the results page may show Edit for this result.
 * - Imported: never (no form).
 * - Client-completed: never.
 * - Otherwise: only when the definition can be completed in the shared practitioner form.
 */
export function canShowResultEdit(params: {
  template: string
  completedBy: ResultCompletedBy
  canCompleteInSharedForm: boolean
}): boolean {
  if (params.template === "imported") return false
  if (params.completedBy === "client") return false
  return params.canCompleteInSharedForm
}
