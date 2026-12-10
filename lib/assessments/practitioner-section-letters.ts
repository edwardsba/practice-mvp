/**
 * AT-10 section letters for Practitioner assessments, from question-numbers
 * order — alongside (not replacing) presentSectionLabels / sectionLetter.
 */

import {
  assignQuestionNumbers,
  type QuestionNumberElement,
} from "@/lib/assessments/question-numbers"
import { stripSectionLetterPrefix } from "@/lib/assessments/section-title-display"

export type PractitionerSectionLabel = {
  groupLabel: string
  /** A, B, C… from section order (AT-10). */
  letter: string
  /** Title without a leading "A. " prefix. */
  title: string
}

/**
 * Ordered unique sections with letters from assignQuestionNumbers.
 * Empty when the definition has no group labels.
 */
export function practitionerSectionLabels(
  elements: readonly QuestionNumberElement[]
): PractitionerSectionLabel[] {
  const numbers = assignQuestionNumbers(elements)
  const ordered: PractitionerSectionLabel[] = []
  const seen = new Set<string>()

  const sorted = [...elements].sort((a, b) => a.displayOrder - b.displayOrder)
  for (const el of sorted) {
    const groupLabel = el.groupLabel?.trim() || ""
    if (!groupLabel || seen.has(groupLabel)) continue
    seen.add(groupLabel)
    const letter =
      numbers.get(el.elementKey)?.sectionLetter ??
      String.fromCharCode(65 + ordered.length)
    ordered.push({
      groupLabel,
      letter,
      title: stripSectionLetterPrefix(groupLabel),
    })
  }
  return ordered
}
