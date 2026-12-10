/**
 * Submit error / required-count wording (AT-24, AT-26). Pure — no React/DB.
 */

export function requiredAnswerCountMessage(count: number): string {
  if (count <= 0) return ""
  if (count === 1) return "1 question needs an answer"
  return `${count} questions need an answer`
}

export const SUBMIT_SEND_FAILED_MESSAGE =
  "Your answers weren't sent. Check your connection and try again."

export const SUBMIT_SIGNED_OUT_MESSAGE =
  "You've been signed out. Sign in again; your answers weren't saved."

export const REQUIRED_QUESTION_ERROR = "Please answer this question."
