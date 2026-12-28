/**
 * FM-10 client history entries — tick / cross model and year parsing. Pure.
 */

import type { HistoryListEntry } from "@/lib/assessments/form-lists"
import type { ClientAnswerState } from "@/lib/client-background/client-answer-colour"
import type { HistoryIssue } from "@/lib/client-background/types"
import { currentPracticeYear } from "@/lib/dates/practice-time"

export type HistoryEntryDecisionChoice = "used" | "kept"

export type HistoryEntryDecision = {
  choice: HistoryEntryDecisionChoice
  at: string
  /** Issue id created by Tick; optional for old decisions. */
  recordId?: string
}

export type HistoryEntryModel = {
  fieldKey: string
  what: string
  when: string
  /** Text after the client prefix. */
  label: string
  state: ClientAnswerState
  status: "waiting" | "ticked" | "crossed" | "already_recorded"
  /** Shown after the label when settled. */
  suffix: string | null
  recordId: string | null
  /** Waiting entries count toward Accept N client changes. */
  isClientChange: boolean
}

/** Field key for an entry under a screening heading. */
export function historyEntryFieldKey(screeningKey: string, index: number): string {
  return `history.entry.${screeningKey}.${index}`
}

export function parseHistoryEntryFieldKey(
  fieldKey: string
): { screeningKey: string; index: number } | null {
  const match = /^history\.entry\.([a-z_]+)\.(\d+)$/.exec(fieldKey)
  if (!match) return null
  return { screeningKey: match[1], index: Number(match[2]) }
}

export function historyAnswerFieldKey(screeningKey: string): string {
  return `history.${screeningKey}`
}

export function parseHistoryAnswerFieldKey(fieldKey: string): string | null {
  const match = /^history\.([a-z_]+)$/.exec(fieldKey)
  if (!match || match[1].startsWith("entry.")) return null
  return match[1]
}

/** Display "Client: {what}, {when}" omitting blanks. */
export function historyEntryLabel(entry: HistoryListEntry): string {
  const what = (entry.what ?? "").trim()
  const when = (entry.when ?? "").trim()
  if (what && when) return `${what}, ${when}`
  return what || when || "Untitled"
}

/**
 * First four-digit year 1900…current year in the when text.
 * "2019" → 2019; "about 2005-ish" → 2005; "since childhood" → null.
 */
export function episodeYearFromWhen(when: string, currentYear: number = currentPracticeYear()): number | null {
  const matches = when.match(/\b(19|20)\d{2}\b/g)
  if (!matches) return null
  for (const raw of matches) {
    const year = Number(raw)
    if (year >= 1900 && year <= currentYear) return year
  }
  return null
}

export function firstEpisodeFromWhen(when: string, currentYear?: number) {
  const year = episodeYearFromWhen(when, currentYear)
  if (year == null) return null
  return {
    startPrecision: "year" as const,
    startValue: String(year),
    endPrecision: "" as const,
    endValue: "",
    endOngoing: false,
    resolvedOrOngoing: "" as const,
  }
}

function titlesMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/** Issues under this heading already on file (same category, about self). */
export function alreadyRecordedIssue(
  what: string,
  issues: readonly HistoryIssue[],
  category: string
): HistoryIssue | null {
  const title = what.trim()
  if (!title) return null
  return (
    issues.find(
      (issue) =>
        issue.about === "self" &&
        issue.category === category &&
        titlesMatch(issue.title, title)
    ) ?? null
  )
}

export function historyEntryModel(input: {
  screeningKey: string
  index: number
  entry: HistoryListEntry
  decision: HistoryEntryDecision | null | undefined
  issues: readonly HistoryIssue[]
  category: string
}): HistoryEntryModel {
  const what = (input.entry.what ?? "").trim()
  const when = (input.entry.when ?? "").trim()
  const fieldKey = historyEntryFieldKey(input.screeningKey, input.index)
  const label = historyEntryLabel(input.entry)
  const existing = alreadyRecordedIssue(what, input.issues, input.category)
  const decision = input.decision

  if (existing && (!decision || decision.choice !== "used" || decision.recordId !== existing.issueId)) {
    // Already on file (and not solely our tick of this same issue showing as ticked).
    if (!decision || decision.choice !== "used") {
      return {
        fieldKey,
        what,
        when,
        label,
        state: "matches",
        status: "already_recorded",
        suffix: "Already recorded",
        recordId: existing.issueId,
        isClientChange: false,
      }
    }
  }

  if (decision?.choice === "used") {
    return {
      fieldKey,
      what,
      when,
      label,
      state: "settled",
      status: "ticked",
      suffix: "Added",
      recordId: decision.recordId ?? existing?.issueId ?? null,
      isClientChange: false,
    }
  }

  if (decision?.choice === "kept") {
    return {
      fieldKey,
      what,
      when,
      label,
      state: "settled",
      status: "crossed",
      suffix: "Not added",
      recordId: null,
      isClientChange: false,
    }
  }

  if (existing) {
    return {
      fieldKey,
      what,
      when,
      label,
      state: "matches",
      status: "already_recorded",
      suffix: "Already recorded",
      recordId: existing.issueId,
      isClientChange: false,
    }
  }

  return {
    fieldKey,
    what,
    when,
    label,
    state: "waiting",
    status: "waiting",
    suffix: null,
    recordId: null,
    isClientChange: true,
  }
}

/** Whether Undo needs ConfirmDialog (practitioner added more than the tick created). */
export function issueHasExtraPractitionerDetail(input: {
  issue: HistoryIssue
  /** Events linked to this issue (episodes / treatments). */
  linkedEventCount: number
  originalWhat: string
}): boolean {
  if (input.issue.treatmentAnswer) return true
  if (!titlesMatch(input.issue.title, input.originalWhat)) return true
  // Tick creates at most one first episode.
  if (input.linkedEventCount > 1) return true
  return false
}
