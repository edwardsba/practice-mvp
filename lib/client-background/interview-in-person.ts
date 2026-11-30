/**
 * In-person client answers on lined interview rows (IV-5).
 * Prompt-only purple "Client:" line (no Use client's / Keep); while the file
 * has no Yes / No, Confirm waits with "Ask in session".
 * AZ.1: money row only; AZ.2–AZ.4 reuse for other rows.
 * Pure — no database.
 */

import type {
  AppliedAnswer,
  ClientBackgroundSuggestions,
} from "@/lib/background-questionnaire/to-client-background"
import type { Demographics } from "@/lib/client-background/types"

/** Display-only client answer (no Use client's / Keep). */
export type PromptOnlyAnswer = {
  label: string
}

export const ASK_IN_SESSION_NOTE = "Ask in session"

export type InPersonLinedRowPrompt = {
  /** Text after "Client: ". */
  clientLabel: string
  /** Attention note under the row; null once the file has a Yes or No. */
  note: string | null
  /** True while Confirm must wait (unanswered-question pattern). */
  blocksConfirm: boolean
}

export function isPromptOnlyAnswer(
  answer: AppliedAnswer<unknown> | PromptOnlyAnswer | null | undefined
): answer is PromptOnlyAnswer {
  return Boolean(answer && !("apply" in answer))
}

/** True when the answer carries an `apply` value for Use client's. */
export function hasClientApply<T>(
  answer: AppliedAnswer<T> | PromptOnlyAnswer | null | undefined
): answer is AppliedAnswer<T> {
  return Boolean(answer && "apply" in answer)
}

/** Build the lined-row prompt for one in-person client answer. */
export function inPersonLinedRowPrompt(
  answer: PromptOnlyAnswer | null | undefined,
  fileHasYesOrNo: boolean
): InPersonLinedRowPrompt | null {
  if (!answer) return null
  return {
    clientLabel: answer.label,
    note: fileHasYesOrNo ? null : ASK_IN_SESSION_NOTE,
    blocksConfirm: !fileHasYesOrNo,
  }
}

/**
 * Pending in-person asks for a section (blocks Confirm while unresolved).
 * AZ.1: section 3 money only.
 */
export function pendingInPersonAsksForSection(
  sectionNumber: number,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  demographics: Demographics
): InPersonLinedRowPrompt[] {
  if (sectionNumber !== 3 || !suggestions) return []
  const money = suggestions.occupation.financialConcerns
  if (!money || hasClientApply(money)) return []
  const prompt = inPersonLinedRowPrompt(money, demographics.occupation.financialConcerns !== null)
  return prompt ? [prompt] : []
}

export function pendingInPersonAskCount(
  sectionNumber: number,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  demographics: Demographics
): number {
  return pendingInPersonAsksForSection(sectionNumber, suggestions, demographics).filter(
    (prompt) => prompt.blocksConfirm
  ).length
}
