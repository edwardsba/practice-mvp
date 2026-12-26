/**
 * Submit error / required-count wording (AT-24, AT-26). Pure — no React/DB.
 * The sentences live in message-words.ts.
 */

import {
  answerThis,
  answersNotSent,
  questionsNeedAnswer,
  signedOutAnswersNotSaved,
} from "@/lib/ui/message-words"

export function requiredAnswerCountMessage(count: number): string {
  return questionsNeedAnswer(count)
}

export const SUBMIT_SEND_FAILED_MESSAGE = answersNotSent()

export const SUBMIT_SIGNED_OUT_MESSAGE = signedOutAnswersNotSaved()

export const REQUIRED_QUESTION_ERROR = answerThis()
