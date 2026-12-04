/**
 * STRESSORS result summary and "Compared over time" table (AS-2, AS-8).
 * Pure — no database, no UI.
 */

import {
  STRESSORS_CATEGORIES,
  type StressorsCategoryKey,
} from "@/lib/assessments/definitions/stressors"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"

export const STRESSORS_COMPARISON_MAX_COLUMNS = 6

export type StressorsCellValue = "Yes" | "No" | "—"

export type ResultSummaryComparisonCell = {
  value: StressorsCellValue
  /** True when both this result and the previous result recorded Yes/No and the answer changed. */
  changed: boolean
}

export type ResultSummaryComparisonRow = {
  key: StressorsCategoryKey
  label: string
  cells: ResultSummaryComparisonCell[]
}

export type ResultSummaryComparisonTable = {
  title: string
  /** Column headers (formatted dates, newest first, capped at 6). */
  dates: string[]
  rows: ResultSummaryComparisonRow[]
}

export type StressorsResultSnapshot = {
  assessmentResultId?: string
  assessmentDate: Date | string
  answers: FormAnswers
}

export type StressorsResultSummaryExtras = {
  assessmentDate?: Date | string | null
  /** This result and up to five earlier STRESSORS results for the client, newest first. */
  stressorsHistory?: readonly StressorsResultSnapshot[]
}

export type StressorsYesItem = {
  key: StressorsCategoryKey
  label: string
  reportNoun: string
  note: string | null
}

/** Format a result date in DT-1 format ("4 Dec 2026") in practice time. */
export function formatStressorsDate(
  value: Date | string | null | undefined
): string {
  if (!value) return "—"
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return "—"
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split("-").map(Number)
      const date = new Date(Date.UTC(year, month - 1, day, 12))
      return date.toLocaleDateString("en-AU", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: PRACTICE_TIMEZONE,
      })
    }
    const parsed = new Date(trimmed)
    if (Number.isNaN(parsed.getTime())) return trimmed
    return parsed.toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: PRACTICE_TIMEZONE,
    })
  }
  if (Number.isNaN(value.getTime())) return "—"
  return value.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: PRACTICE_TIMEZONE,
  })
}

function sortableTimestamp(value: Date | string): number | null {
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isNaN(ms) ? null : ms
  }
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number)
    return Date.UTC(year, month - 1, day, 12)
  }
  const ms = Date.parse(trimmed)
  return Number.isNaN(ms) ? null : ms
}

function cellValueFor(
  answers: FormAnswers,
  key: StressorsCategoryKey
): StressorsCellValue {
  const raw = answers[key]?.[0]
  if (raw === "yes") return "Yes"
  if (raw === "no") return "No"
  return "—"
}

/** Ordered Yes categories from a STRESSORS result, with optional practitioner note. */
export function stressorsYesItems(answers: FormAnswers): StressorsYesItem[] {
  const items: StressorsYesItem[] = []
  for (const category of STRESSORS_CATEGORIES) {
    if (answers[category.key]?.[0] !== "yes") continue
    const note = (answers[category.noteKey]?.[0] ?? "").trim() || null
    items.push({
      key: category.key,
      label: category.label,
      reportNoun: category.reportNoun,
      note,
    })
  }
  return items
}

/** Summary sentence for a STRESSORS result. */
export function stressorsSummaryLine(answers: FormAnswers): string {
  const yesItems = stressorsYesItems(answers)
  if (yesItems.length === 0) return "No current stressors recorded"
  return `Current stressors: ${yesItems.map((item) => item.label).join(", ")}`
}

/**
 * Build the "Compared over time" table for STRESSORS (AS-8).
 * - Columns: newest first, capped at 6 (this result + up to 5 earlier).
 * - Rows: the ten categories in definition order.
 * - Cells: "Yes", "No", or "—" when not recorded.
 * - A cell is bold (`changed: true`) when both it and the previous result
 *   recorded "Yes" or "No" and the answer changed.
 * - Notes are omitted from the comparison table.
 */
export function buildStressorsComparisonTable(
  results: readonly StressorsResultSnapshot[]
): ResultSummaryComparisonTable {
  const ordered = results
    .map((item, index) => ({
      item,
      index,
      ts: sortableTimestamp(item.assessmentDate),
    }))
    .sort((a, b) => {
      if (a.ts != null && b.ts != null && a.ts !== b.ts) {
        return b.ts - a.ts
      }
      return a.index - b.index
    })
    .slice(0, STRESSORS_COMPARISON_MAX_COLUMNS)
    .map((entry) => entry.item)

  const dates = ordered.map((entry) => formatStressorsDate(entry.assessmentDate))

  const rows: ResultSummaryComparisonRow[] = STRESSORS_CATEGORIES.map(
    (category) => {
      const values = ordered.map((entry) =>
        cellValueFor(entry.answers, category.key)
      )
      const cells: ResultSummaryComparisonCell[] = values.map((value, idx) => {
        const previous = values[idx + 1]
        const changed =
          previous !== undefined &&
          value !== "—" &&
          previous !== "—" &&
          value !== previous
        return { value, changed }
      })
      return {
        key: category.key,
        label: category.label,
        cells,
      }
    }
  )

  return {
    title: "Compared over time",
    dates,
    rows,
  }
}

/**
 * Summary box content for a STRESSORS result (AS-2, AS-8).
 */
export function stressorsResultSummary(
  answers: FormAnswers,
  _elements: FormElement[],
  extras?: StressorsResultSummaryExtras
): Array<{
  label: string
  value: string
  lead?: string
  comparisonTable?: ResultSummaryComparisonTable
}> {
  const history =
    extras?.stressorsHistory && extras.stressorsHistory.length > 0
      ? extras.stressorsHistory
      : [
          {
            assessmentDate: extras?.assessmentDate ?? "",
            answers,
          },
        ]

  return [
    {
      label: "",
      value: stressorsSummaryLine(answers),
      comparisonTable: buildStressorsComparisonTable(history),
    },
  ]
}
