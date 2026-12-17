/**
 * Client-form progress chips (CP-2 / CP-10).
 * Nothing in the self-report is required — "answered" means any answer,
 * including No / None of these / Not sure / in person.
 */

import {
  elementHasAnswer,
  visibleElementKeys,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { isListCardCompletelyEmpty } from "@/lib/assessments/form-lists"
import { UNGROUPED_SECTION_KEY } from "@/lib/assessments/section-presentation"
import type { SectionStatus } from "@/lib/section-status"

/** A start-empty list with no cards, or only blank cards, counts as answered for the chip. */
function startEmptyListHasNoCards(
  element: FormElement,
  answers: FormAnswers
): boolean {
  if (
    element.elementType !== "person_list" &&
    element.elementType !== "history_list"
  ) {
    return false
  }
  if (element.listConfig?.startEmpty !== true) return false
  const values = answers[element.elementKey] ?? []
  if (values.length === 0) return true
  const mode = element.elementType === "person_list" ? "person" : "history"
  return values.every((raw) =>
    isListCardCompletelyEmpty(mode, raw, element.listConfig)
  )
}

/**
 * Count visible questions on a page that still have no answer (CP-10).
 * Skips notes and hidden elements (show_when / parent). Person lists need a
 * first name on every card; history lists need "What was it?" on every card.
 * An empty auto-added card leaves the list unanswered.
 */
export function countVisibleUnansweredQuestions(
  elements: FormElement[],
  answers: FormAnswers,
  groupLabel: string,
  answeredKeys?: ReadonlySet<string>
): number {
  const visible = visibleElementKeys(elements, answers)
  let left = 0
  for (const element of elements) {
    const inGroup =
      groupLabel === UNGROUPED_SECTION_KEY
        ? true
        : element.groupLabel === groupLabel
    if (!inGroup) continue
    if (!visible.has(element.elementKey)) continue
    if (element.elementType === "note") continue
    if (answeredKeys?.has(element.elementKey)) continue
    if (startEmptyListHasNoCards(element, answers)) continue
    if (!elementHasAnswer(element, answers)) left += 1
  }
  return left
}

/**
 * Apply visit-based chip states for client forms (CP-10):
 * - current page → dark (isCurrent); wins over every other colour
 * - not opened → grey (not_started)
 * - visited, any visible unanswered → amber (left) with the count
 * - visited, all answered → green (done)
 * skipped unchanged.
 *
 * `section.left` must already be the visible-unanswered count
 * (see countVisibleUnansweredQuestions).
 */
export function applyClientVisitSectionStatuses(
  sections: SectionStatus[],
  params: {
    currentGroupLabel: string | null
    visitedGroupLabels: ReadonlySet<string>
  }
): SectionStatus[] {
  return sections.map((section) => {
    if (section.status === "skipped") {
      return { ...section, isCurrent: false }
    }

    const isCurrent = section.groupLabel === params.currentGroupLabel
    const visited = params.visitedGroupLabels.has(section.groupLabel)
    const left = section.left

    if (isCurrent) {
      return {
        ...section,
        status: left > 0 ? ("left" as const) : ("done" as const),
        toConfirm: 0,
        isCurrent: true,
      }
    }

    if (!visited) {
      return {
        ...section,
        status: "not_started" as const,
        left: 0,
        toConfirm: 0,
        isCurrent: false,
      }
    }

    if (left > 0) {
      return {
        ...section,
        status: "left" as const,
        toConfirm: 0,
        isCurrent: false,
      }
    }

    return {
      ...section,
      status: "done" as const,
      left: 0,
      toConfirm: 0,
      isCurrent: false,
    }
  })
}

/**
 * Record a section group label as visited (pure, deduped).
 * Used by both paged and one-page client forms (CP-10).
 */
export function markClientSectionVisited(
  visited: readonly string[],
  groupLabel: string | null | undefined
): string[] {
  if (!groupLabel) return [...visited]
  if (visited.includes(groupLabel)) return [...visited]
  return [...visited, groupLabel]
}
