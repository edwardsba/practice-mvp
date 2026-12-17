import type { FormElement } from "@/lib/assessments/form-rules"

/**
 * Whether a subgroupAsCards bucket should draw the bordered panel chrome (CP-9).
 * An unlabelled group that is only a single tick already has its own box (CP-12, FM-15).
 */
export function subgroupCardNeedsPanel(
  label: string | null,
  elements: readonly FormElement[]
): boolean {
  if (label) return true
  if (elements.length !== 1) return true
  return elements[0]?.elementType !== "tick"
}
