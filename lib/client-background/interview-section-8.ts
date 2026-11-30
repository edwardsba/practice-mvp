/**
 * Section 8 (Client history) FM-9 / FM-10 helpers — pure.
 * Yes / No lines + tick/cross entries drive Confirm counts and Accept.
 */

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { HistoryListEntry } from "@/lib/assessments/form-lists"
import {
  clearClientDecision,
  confirmSectionAnswers,
  INTERVIEW_SECTIONS,
  setClientDecision,
  setItemAnswer,
  type InterviewAnswersJson,
  type InterviewClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  firstEpisodeFromWhen,
  historyAnswerFieldKey,
  historyEntryFieldKey,
  historyEntryModel,
  type HistoryEntryDecision,
  type HistoryEntryModel,
} from "@/lib/client-background/interview-history-entries"
import {
  HISTORY_QUESTIONS,
  type HistoryQuestionKey,
} from "@/lib/client-background/interview-history"
import {
  ynLineModel,
  ynRecordedFromStored,
  type YnClientSource,
  type YnLineModel,
} from "@/lib/client-background/interview-yn-line"
import type { HistoryIssue } from "@/lib/client-background/types"

const SECTION_8 = INTERVIEW_SECTIONS.find((section) => section.number === 8)!

export const SECTION_8_ENTRY_KEYS = ["illness_injury", "emotional_problems"] as const

export type Section8YnRow = {
  screeningKey: HistoryQuestionKey
  itemKey: string
  model: YnLineModel
  clientYesNo: "yes" | "no" | null
}

export type Section8EntryRow = HistoryEntryModel & {
  screeningKey: string
  index: number
  entry: HistoryListEntry
  category: string
}

function clientSourceFor(
  screeningKey: HistoryQuestionKey,
  suggestions: ClientBackgroundSuggestions | null | undefined
): YnClientSource {
  if (!suggestions) return { kind: "no_self_report" }
  if (screeningKey === "other_significant_events") return { kind: "not_in_self_report" }
  const row = suggestions.history?.[screeningKey]
  if (!row) return { kind: "not_in_self_report" }
  return row.source
}

export function section8YnRows(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined
): Section8YnRow[] {
  return SECTION_8.items.map((item) => {
    const screeningKey = item.key.slice(3) as HistoryQuestionKey
    const answer = answers.items[item.key]
    const recorded = ynRecordedFromStored(answer?.value)
    const source = clientSourceFor(screeningKey, suggestions)
    const model = ynLineModel({
      source,
      recorded,
      confirmed: Boolean(answer?.confirmed),
    })
    return {
      screeningKey,
      itemKey: item.key,
      model,
      clientYesNo: model.clientYesNo,
    }
  })
}

export function section8EntryRows(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[]
): Section8EntryRow[] {
  if (!suggestions?.history) return []
  const rows: Section8EntryRow[] = []
  for (const screeningKey of SECTION_8_ENTRY_KEYS) {
    const entries = suggestions.history[screeningKey]?.entries ?? []
    const category = HISTORY_QUESTIONS[screeningKey].eventType ?? screeningKey
    entries.forEach((entry, index) => {
      const fieldKey = historyEntryFieldKey(screeningKey, index)
      const raw = answers.clientDecisions[fieldKey]
      const decision: HistoryEntryDecision | null = raw
        ? {
            choice: raw.choice,
            at: raw.at,
            ...(raw.recordId ? { recordId: raw.recordId } : {}),
          }
        : null
      const model = historyEntryModel({
        screeningKey,
        index,
        entry,
        decision,
        issues,
        category,
      })
      rows.push({
        ...model,
        screeningKey,
        index,
        entry,
        category,
      })
    })
  }
  return rows
}

/** Yellow = to answer; purple + waiting entries = client changes. */
export function section8ConfirmCounts(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[]
): { unanswered: number; clientChanges: number; ynRows: Section8YnRow[]; entryRows: Section8EntryRow[] } {
  const ynRows = section8YnRows(answers, suggestions)
  const entryRows = section8EntryRows(answers, suggestions, issues)
  const unanswered = ynRows.filter((row) => row.model.needsAnswer).length
  const clientChanges =
    ynRows.filter((row) => row.model.isClientChange).length +
    entryRows.filter((row) => row.isClientChange).length
  return { unanswered, clientChanges, ynRows, entryRows }
}

/** Waiting field keys the Accept button will apply (purple answers + waiting entries). */
export function section8WaitingFieldKeys(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[]
): string[] {
  const { ynRows, entryRows } = section8ConfirmCounts(answers, suggestions, issues)
  return [
    ...ynRows.filter((row) => row.model.isClientChange).map((row) => historyAnswerFieldKey(row.screeningKey)),
    ...entryRows.filter((row) => row.isClientChange).map((row) => row.fieldKey),
  ]
}

export type AcceptSection8Result =
  | {
      ok: true
      answers: InterviewAnswersJson
      /** Issues to create for waiting entries (title + category + optional year). */
      issuesToCreate: Array<{
        fieldKey: string
        category: string
        title: string
        when: string
        firstEpisode: ReturnType<typeof firstEpisodeFromWhen>
      }>
    }
  | { ok: false; error: string }

/**
 * Apply purple Yes/No answers as confirmed client choices, and list waiting entries to tick.
 * Caller creates issues then records decisions with recordId. Pure — no DB.
 */
export function prepareAcceptSection8(input: {
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  issues: readonly HistoryIssue[]
  expectedFieldKeys: readonly unknown[]
  at: string
}): AcceptSection8Result {
  const counts = section8ConfirmCounts(input.answers, input.suggestions, input.issues)
  if (counts.unanswered > 0) {
    return {
      ok: false,
      error:
        counts.unanswered === 1
          ? "Answer 1 question first"
          : `Answer ${counts.unanswered} questions first`,
    }
  }
  const waiting = section8WaitingFieldKeys(input.answers, input.suggestions, input.issues)
  const expected = new Set(
    input.expectedFieldKeys.filter((key): key is string => typeof key === "string" && key.trim().length > 0)
  )
  if (
    expected.size !== input.expectedFieldKeys.length ||
    expected.size !== waiting.length ||
    waiting.some((key) => !expected.has(key))
  ) {
    return {
      ok: false,
      error: "The client's answers waiting in this section have changed. Reload the page and try again.",
    }
  }

  let answers = input.answers
  const issuesToCreate: Extract<AcceptSection8Result, { ok: true }>["issuesToCreate"] = []

  for (const row of counts.ynRows) {
    if (!row.model.isClientChange || row.clientYesNo == null) continue
    answers = setItemAnswer(answers, row.itemKey, row.clientYesNo)
    answers = setClientDecision(
      answers,
      historyAnswerFieldKey(row.screeningKey),
      "used",
      input.at
    )
  }

  for (const row of counts.entryRows) {
    if (!row.isClientChange) continue
    issuesToCreate.push({
      fieldKey: row.fieldKey,
      category: row.category,
      title: row.what,
      when: row.when,
      firstEpisode: firstEpisodeFromWhen(row.when),
    })
  }

  return { ok: true, answers, issuesToCreate }
}

/** After issues are created, record used decisions and confirm the section. */
export function finishAcceptSection8(input: {
  answers: InterviewAnswersJson
  created: Array<{ fieldKey: string; recordId: string }>
  at: string
}): { ok: true; answers: InterviewAnswersJson } | { ok: false; error: string } {
  let answers = input.answers
  for (const row of input.created) {
    answers = setClientDecision(answers, row.fieldKey, "used", input.at, row.recordId)
  }
  const confirmed = confirmSectionAnswers(answers, 8, {}, [], input.at)
  if (!confirmed.ok) return { ok: false, error: confirmed.error }
  return { ok: true, answers: confirmed.answers }
}

export function decisionFromClientDecisions(
  decisions: Record<string, InterviewClientDecision>,
  fieldKey: string
): HistoryEntryDecision | null {
  const raw = decisions[fieldKey]
  if (!raw) return null
  return {
    choice: raw.choice,
    at: raw.at,
    ...(raw.recordId ? { recordId: raw.recordId } : {}),
  }
}

export function clearHistoryEntryDecision(
  answers: InterviewAnswersJson,
  fieldKey: string
): InterviewAnswersJson {
  return clearClientDecision(answers, fieldKey)
}
