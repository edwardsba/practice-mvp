/**
 * Sections 8–9 history FM-9 (and section 8 FM-10) helpers — pure.
 * Yes / No lines (+ section 8 tick/cross entries) drive Confirm counts and Accept.
 */

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { HistoryListEntry } from "@/lib/assessments/form-lists"
import { couldNot } from "@/lib/ui/message-words"
import {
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
import { formatHistoryCategoryFacts } from "@/lib/client-background/interview-facts"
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
import type { EventRecord, HistoryIssue } from "@/lib/client-background/types"

const SECTION_CLIENT_HISTORY = INTERVIEW_SECTIONS.find((section) => section.id === "client-history")!
const SECTION_FAMILY_HISTORY = INTERVIEW_SECTIONS.find(
  (section) => section.id === "significant-other-history"
)!

export const SECTION_8_ENTRY_KEYS = ["illness_injury", "emotional_problems"] as const

/** Screening keys never asked on the self-report (yellow "Not in the self-report"). */
const NOT_IN_SELF_REPORT_KEYS = new Set<string>([
  "other_significant_events",
  "family_self_harm",
])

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

export type HistoryYnSectionNumber = 13 | 14

function historySectionDef(sectionNumber: HistoryYnSectionNumber) {
  return sectionNumber === 13 ? SECTION_CLIENT_HISTORY : SECTION_FAMILY_HISTORY
}

function clientSourceFor(
  screeningKey: HistoryQuestionKey,
  suggestions: ClientBackgroundSuggestions | null | undefined
): YnClientSource {
  if (!suggestions) return { kind: "no_self_report" }
  if (NOT_IN_SELF_REPORT_KEYS.has(screeningKey)) return { kind: "not_in_self_report" }
  const row = suggestions.history?.[screeningKey]
  if (!row) return { kind: "not_in_self_report" }
  return row.source
}

/** Screening keys (or item keys `s8_…` / `s9_…`) that have tree entries on file. */
export type HistoryYnEntriesMap = Readonly<Partial<Record<string, boolean>>>

/**
 * Same presence test as the interview page / tree lock: any issue or event
 * fact line under the heading means the line reads Yes.
 */
export function historyYnEntriesFromFile(
  sectionNumber: HistoryYnSectionNumber,
  issues: readonly HistoryIssue[],
  events: readonly EventRecord[]
): HistoryYnEntriesMap {
  const section = historySectionDef(sectionNumber)
  const about = sectionNumber === 13 ? "self" : "significant_other"
  const out: Record<string, boolean> = {}
  for (const item of section.items) {
    const screeningKey = item.key.slice(3) as HistoryQuestionKey
    const has = formatHistoryCategoryFacts(screeningKey, [...issues], [...events], about).length > 0
    if (!has) continue
    out[screeningKey] = true
    out[item.key] = true
  }
  return out
}

function headingHasEntries(
  screeningKey: HistoryQuestionKey,
  itemKey: string,
  hasEntries: HistoryYnEntriesMap | undefined
): boolean {
  if (!hasEntries) return false
  return Boolean(hasEntries[screeningKey] || hasEntries[itemKey])
}

function historyYnRowsForSection(
  sectionNumber: HistoryYnSectionNumber,
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasEntries: HistoryYnEntriesMap = {}
): Section8YnRow[] {
  const section = historySectionDef(sectionNumber)
  return section.items.map((item) => {
    const screeningKey = item.key.slice(3) as HistoryQuestionKey
    const answer = answers.items[item.key]
    const recorded = ynRecordedFromStored(answer?.value)
    const source = clientSourceFor(screeningKey, suggestions)
    const model = ynLineModel({
      source,
      recorded,
      confirmed: Boolean(answer?.confirmed),
      hasEntries: headingHasEntries(screeningKey, item.key, hasEntries),
    })
    return {
      screeningKey,
      itemKey: item.key,
      model,
      clientYesNo: model.clientYesNo,
    }
  })
}

export function section8YnRows(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasEntries: HistoryYnEntriesMap = {}
): Section8YnRow[] {
  return historyYnRowsForSection(13, answers, suggestions, hasEntries)
}

export function section9YnRows(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasEntries: HistoryYnEntriesMap = {}
): Section8YnRow[] {
  return historyYnRowsForSection(14, answers, suggestions, hasEntries)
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

/** Yellow = to answer; purple (+ section 8 waiting entries) = client changes. */
export function historyYnConfirmCounts(
  sectionNumber: HistoryYnSectionNumber,
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[] = [],
  hasEntries: HistoryYnEntriesMap = {}
): { unanswered: number; clientChanges: number; ynRows: Section8YnRow[]; entryRows: Section8EntryRow[] } {
  const ynRows = historyYnRowsForSection(sectionNumber, answers, suggestions, hasEntries)
  const entryRows =
    sectionNumber === 13 ? section8EntryRows(answers, suggestions, issues) : []
  const unanswered = ynRows.filter((row) => row.model.needsAnswer).length
  const clientChanges =
    ynRows.filter((row) => row.model.isClientChange).length +
    entryRows.filter((row) => row.isClientChange).length
  return { unanswered, clientChanges, ynRows, entryRows }
}

export function section8ConfirmCounts(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[],
  hasEntries: HistoryYnEntriesMap = {}
) {
  return historyYnConfirmCounts(13, answers, suggestions, issues, hasEntries)
}

export function section9ConfirmCounts(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasEntries: HistoryYnEntriesMap = {}
) {
  return historyYnConfirmCounts(14, answers, suggestions, [], hasEntries)
}

/** Waiting field keys the Accept button will apply (purple answers + waiting entries). */
export function historyYnWaitingFieldKeys(
  sectionNumber: HistoryYnSectionNumber,
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[] = [],
  hasEntries: HistoryYnEntriesMap = {}
): string[] {
  const { ynRows, entryRows } = historyYnConfirmCounts(
    sectionNumber,
    answers,
    suggestions,
    issues,
    hasEntries
  )
  return [
    ...ynRows.filter((row) => row.model.isClientChange).map((row) => historyAnswerFieldKey(row.screeningKey)),
    ...entryRows.filter((row) => row.isClientChange).map((row) => row.fieldKey),
  ]
}

export function section8WaitingFieldKeys(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  issues: readonly HistoryIssue[],
  hasEntries: HistoryYnEntriesMap = {}
): string[] {
  return historyYnWaitingFieldKeys(13, answers, suggestions, issues, hasEntries)
}

export function section9WaitingFieldKeys(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasEntries: HistoryYnEntriesMap = {}
): string[] {
  return historyYnWaitingFieldKeys(14, answers, suggestions, [], hasEntries)
}

/**
 * Before Confirm: headings with entries on file are Yes (confirmed), except when
 * the client answered No and the practitioner hasn't confirmed Yes yet (FM-11:
 * confirming with warnings leaves yellow items yellow).
 */
export function settleHistoryYnEntriesAsYes(
  sectionNumber: HistoryYnSectionNumber,
  answers: InterviewAnswersJson,
  hasEntries: HistoryYnEntriesMap,
  suggestions?: ClientBackgroundSuggestions | null
): InterviewAnswersJson {
  const section = historySectionDef(sectionNumber)
  let next = answers
  for (const item of section.items) {
    const screeningKey = item.key.slice(3) as HistoryQuestionKey
    if (!headingHasEntries(screeningKey, item.key, hasEntries)) continue
    const existing = next.items[item.key]
    if (existing?.value === "yes" && existing.confirmed) continue
    if (suggestions && clientSourceFor(screeningKey, suggestions).kind === "no") continue
    next = setItemAnswer(next, item.key, "yes")
  }
  return next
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
 * Apply purple Yes/No answers as confirmed client choices, and list waiting entries to tick
 * (section 8 only). Caller creates issues then records decisions with recordId. Pure — no DB.
 */
export function prepareAcceptHistoryYnSection(input: {
  sectionNumber: HistoryYnSectionNumber
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  issues: readonly HistoryIssue[]
  expectedFieldKeys: readonly unknown[]
  at: string
  hasEntries?: HistoryYnEntriesMap
}): AcceptSection8Result {
  const hasEntries = input.hasEntries ?? {}
  const settled = settleHistoryYnEntriesAsYes(
    input.sectionNumber,
    input.answers,
    hasEntries,
    input.suggestions
  )
  const counts = historyYnConfirmCounts(
    input.sectionNumber,
    settled,
    input.suggestions,
    input.issues,
    hasEntries
  )
  // FM-11: open yellow items are warnings and never block Accept + Confirm.
  const waiting = historyYnWaitingFieldKeys(
    input.sectionNumber,
    settled,
    input.suggestions,
    input.issues,
    hasEntries
  )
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

  let answers = settled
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

export function prepareAcceptSection8(input: {
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  issues: readonly HistoryIssue[]
  expectedFieldKeys: readonly unknown[]
  at: string
  hasEntries?: HistoryYnEntriesMap
}): AcceptSection8Result {
  return prepareAcceptHistoryYnSection({ ...input, sectionNumber: 13 })
}

export function prepareAcceptSection9(input: {
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  expectedFieldKeys: readonly unknown[]
  at: string
  hasEntries?: HistoryYnEntriesMap
}): AcceptSection8Result {
  return prepareAcceptHistoryYnSection({
    sectionNumber: 14,
    answers: input.answers,
    suggestions: input.suggestions,
    issues: [],
    expectedFieldKeys: input.expectedFieldKeys,
    at: input.at,
    hasEntries: input.hasEntries,
  })
}

/** After issues are created (section 13), record used decisions and confirm the section. */
export function finishAcceptHistoryYnSection(input: {
  sectionNumber: HistoryYnSectionNumber
  answers: InterviewAnswersJson
  created: Array<{ fieldKey: string; recordId: string }>
  at: string
}): { ok: true; answers: InterviewAnswersJson } | { ok: false; error: string } {
  const answers = input.answers
  for (const row of input.created) {
    const decision = answers.clientDecisions[row.fieldKey]
    if (decision?.recordId !== row.recordId || decision.restore?.kind !== "history_entry") {
      return { ok: false, error: couldNot("confirm", "the interview section") }
    }
  }
  const confirmed = confirmSectionAnswers(answers, input.sectionNumber, {}, [], input.at)
  if (!confirmed.ok) return { ok: false, error: confirmed.error }
  return { ok: true, answers: confirmed.answers }
}

export function finishAcceptSection8(input: {
  answers: InterviewAnswersJson
  created: Array<{ fieldKey: string; recordId: string }>
  at: string
}): { ok: true; answers: InterviewAnswersJson } | { ok: false; error: string } {
  return finishAcceptHistoryYnSection({ ...input, sectionNumber: 13 })
}

export function finishAcceptSection9(input: {
  answers: InterviewAnswersJson
  at: string
}): { ok: true; answers: InterviewAnswersJson } | { ok: false; error: string } {
  return finishAcceptHistoryYnSection({
    sectionNumber: 14,
    answers: input.answers,
    created: [],
    at: input.at,
  })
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

