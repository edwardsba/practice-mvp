/**
 * Shared practitioner form submit / leave helpers (AT-19, AT-24, AT-26).
 * Used by Questionnaire and Practitioner assessment templates — do not duplicate.
 */

import { unstable_rethrow } from "next/navigation"

import type { FormValidationError } from "@/lib/assessments/form-rules"
import type { SavePractitionerAssessmentState } from "@/lib/assessments/save-practitioner-assessment"
import {
  REQUIRED_QUESTION_ERROR,
  SUBMIT_SEND_FAILED_MESSAGE,
  SUBMIT_SIGNED_OUT_MESSAGE,
  requiredAnswerCountMessage,
} from "@/lib/assessments/submit-error-copy"

export function discardAnswersCopy() {
  return {
    title: "Discard your answers?",
    description: "You have unsaved answers. Discard them, or keep editing.",
    confirmLabel: "Discard",
  }
}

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

export type InterpretedSaveFailure = {
  submitError: string
  fieldErrors: FormValidationError[]
}

/** Map a save-action failure into SubmitErrorLine + field errors. */
export function interpretSaveFailure(
  result: SavePractitionerAssessmentState
): InterpretedSaveFailure {
  const message = result.error?.trim() || SUBMIT_SEND_FAILED_MESSAGE
  if (/sign\s*in|session|authenticated|logged\s*in/i.test(message)) {
    return { submitError: SUBMIT_SIGNED_OUT_MESSAGE, fieldErrors: [] }
  }
  if (result.fieldErrors?.length) {
    const fieldErrors = withRequiredQuestionErrors(result.fieldErrors)
    return {
      submitError: requiredAnswerCountMessage(fieldErrors.length),
      fieldErrors,
    }
  }
  return { submitError: message, fieldErrors: [] }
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

/**
 * Catch handler for practitioner save actions that end with `redirect()`.
 * Next control signals (redirect, notFound, …) are rethrown; only a real
 * failure runs `onFailure` (set send-failed message + dirty).
 */
export function catchPractitionerSaveFailure(
  error: unknown,
  onFailure: () => void
): void {
  unstable_rethrow(error)
  onFailure()
}

export { SUBMIT_SEND_FAILED_MESSAGE, requiredAnswerCountMessage }
