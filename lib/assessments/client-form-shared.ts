/**
 * Shared client form helpers (AT-16 / AT-18 / AT-20 / AT-24).
 * Reused by the Client form template — keep in sync with the questionnaire client flow.
 */

import {
  validateAnswers,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { UNGROUPED_SECTION_KEY } from "@/lib/assessments/section-presentation"
import {
  REQUIRED_QUESTION_ERROR,
  SUBMIT_SEND_FAILED_MESSAGE,
  requiredAnswerCountMessage,
} from "@/lib/assessments/submit-error-copy"

export { REQUIRED_QUESTION_ERROR, SUBMIT_SEND_FAILED_MESSAGE, requiredAnswerCountMessage }

export function withRequiredQuestionErrors(
  errors: FormValidationError[]
): FormValidationError[] {
  return errors.map((error) => ({
    ...error,
    message:
      error.message === "This question is required."
        ? REQUIRED_QUESTION_ERROR
        : error.message,
  }))
}

/**
 * Required-answer check scoped to one section/page (AT-20 Next).
 * Visibility uses the full form; only errors in that group are returned.
 * Pass null / UNGROUPED for the whole form.
 */
export function validateAnswersInGroup(
  elements: FormElement[],
  answers: FormAnswers,
  groupLabel: string | null | undefined
): FormValidationError[] {
  const allErrors = validateAnswers(elements, answers)
  if (groupLabel == null || groupLabel === UNGROUPED_SECTION_KEY) {
    return allErrors
  }
  const keysInGroup = new Set(
    elements
      .filter((el) => el.groupLabel === groupLabel)
      .map((el) => el.elementKey)
  )
  return allErrors.filter((error) => keysInGroup.has(error.elementKey))
}

export function scrollAndFocusQuestion(elementKey: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(`question-${elementKey}`)
    el?.scrollIntoView({ behavior: "smooth", block: "center" })
    const focusable = el?.querySelector<HTMLElement>(
      "input, textarea, button, [tabindex]"
    )
    focusable?.focus()
  })
}

/** Copy for the public invalid / expired / used link page (AT-26). */
export const INVALID_LINK_MESSAGE =
  "This link is no longer valid. Please contact the practice if you need a new link."
