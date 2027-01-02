/**
 * Which of the interview's items count towards a disorder's symptom criteria, and how many
 * are needed. Item numbers only: the words come from the report. A disorder that isn't here
 * has no single count (social anxiety disorder needs every criterion), so none is shown.
 */

export type CriteriaRule = { items: readonly string[]; needed: number; followUps?: readonly string[] }

const pd = (from: number, to: number, needed: number): CriteriaRule => ({
  items: Array.from({ length: to - from + 1 }, (_, index) => `PD${from + index}`),
  needed,
})
const f = (from: number, to: number, needed: number): CriteriaRule => ({
  items: Array.from({ length: to - from + 1 }, (_, index) => `F${from + index}`),
  needed,
})

export const CRITERIA_RULES: readonly CriteriaRule[] = [
  // Current and past major depressive episode
  {
    items: ["A1", "A2", "A3", "A6", "A9", "A12", "A13", "A16", "A17"],
    needed: 5,
    followUps: ["A4", "A5", "A7", "A8", "A10", "A11", "A14", "A15"],
  },
  {
    items: ["A27", "A28", "A29", "A32", "A35", "A38", "A39", "A42", "A43"],
    needed: 5,
    followUps: ["A30", "A31", "A33", "A34", "A36", "A37", "A40", "A41"],
  },
  f(3, 15, 4), // panic attack
  f(44, 48, 2), // agoraphobia
  f(114, 119, 3), // generalised anxiety
  { items: ["OF2", "OF3", "OF4", "OF5", "OF6", "OF7", "OF8", "OF9"], needed: 3 }, // separation anxiety
  pd(1, 7, 4), // avoidant
  pd(9, 16, 5), // dependent
  pd(18, 25, 4), // obsessive-compulsive
  pd(27, 33, 4), // paranoid
  pd(36, 44, 5), // schizotypal
  pd(47, 53, 4), // schizoid
  pd(56, 63, 5), // histrionic
  pd(65, 73, 5), // narcissistic
  pd(75, 83, 5), // borderline
]

/** A question asked only because of the one above it. */
export function isFollowUp(reference: string): boolean {
  return CRITERIA_RULES.some((rule) => rule.followUps?.includes(reference))
}

/**
 * The count for one section's items. Null when the section has no rule, or the interview
 * stopped before reaching every item: a skipped item is not a criterion that wasn't met.
 */
export function countCriteria(
  items: readonly { reference: string; rating: string }[]
): { met: number; total: number; needed: number } | null {
  const ratings = new Map(items.map((item) => [item.reference, item.rating]))
  const rule = CRITERIA_RULES.find((entry) => entry.items.every((reference) => ratings.get(reference)))
  if (!rule) return null
  const met = rule.items.filter((reference) => ratings.get(reference) === "Threshold").length
  return { met, total: rule.items.length, needed: rule.needed }
}
