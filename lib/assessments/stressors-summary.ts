/**
 * STRESSORS result summary and "Compared over time" table (AS-2, AS-8, AS-9).
 * Pure — no database, no UI.
 */

import { assignQuestionNumbers } from "@/lib/assessments/question-numbers"
import {
  STRESSORS_CATEGORIES,
  STRESSORS_ELEMENTS,
  type StressorsCategoryKey,
} from "@/lib/assessments/definitions/stressors"
import {
  IN_PERSON_VALUE,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"

export const STRESSORS_COMPARISON_MAX_COLUMNS = 6

export type StressorsCompletedBy = "client" | "practitioner"

export type StressorsCellValue = "Yes" | "No" | "In person" | "—"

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
  /** Column headers (formatted dates, plus " · client" when client-completed; newest first, max 6). */
  dates: string[]
  rows: ResultSummaryComparisonRow[]
}

export type StressorsResultSnapshot = {
  assessmentResultId?: string
  assessmentDate: Date | string
  completedBy?: StressorsCompletedBy
  answers: FormAnswers
}

export type StressorsResultSummaryExtras = {
  assessmentDate?: Date | string | null
  completedBy?: StressorsCompletedBy
  /** This result and up to five earlier STRESSORS results for the client, newest first. */
  stressorsHistory?: readonly StressorsResultSnapshot[]
}

export type StressorsYesItem = {
  key: StressorsCategoryKey
  label: string
}

/**
 * A result is client-completed when its instance has an assessment_access_links
 * row with submitted_at set; otherwise practitioner-completed (no new DB column).
 */
export function completedByFromAccessLink(
  link: { submittedAt: Date | string | null } | null | undefined
): StressorsCompletedBy {
  return link?.submittedAt != null ? "client" : "practitioner"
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
  if (raw === IN_PERSON_VALUE) return "In person"
  return "—"
}

function isRecordedYesNo(value: StressorsCellValue | undefined): boolean {
  return value === "Yes" || value === "No"
}

/** Ordered Yes categories from a STRESSORS result. */
export function stressorsYesItems(answers: FormAnswers): StressorsYesItem[] {
  const items: StressorsYesItem[] = []
  for (const category of STRESSORS_CATEGORIES) {
    if (answers[category.key]?.[0] !== "yes") continue
    items.push({
      key: category.key,
      label: category.label,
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
 * Build the "Compared over time" table for STRESSORS (AS-8, AS-9).
 * - Columns: newest first, capped at 6 (this result + up to 5 earlier),
 *   client-completed columns marked " · client".
 * - Rows: the 13 active categories in definition order (retired questions omitted).
 * - Cells: "Yes", "No", "In person", or "—" when not recorded.
 * - A cell is bold (`changed: true`) when both it and the previous result
 *   recorded "Yes" or "No" and the answer changed.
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

  const dates = ordered.map((entry) => {
    const base = formatStressorsDate(entry.assessmentDate)
    return entry.completedBy === "client" ? `${base} · client` : base
  })

  // Questionnaire-style full references (1, 2, …) — Stressors has no lettered sections.
  const numbers = assignQuestionNumbers(
    STRESSORS_ELEMENTS.map((el) => ({
      elementKey: el.elementKey,
      elementType: el.elementType,
      displayOrder: el.displayOrder,
      groupLabel: null,
      parentElementKey: el.parentElementKey,
    }))
  )

  const rows: ResultSummaryComparisonRow[] = STRESSORS_CATEGORIES.map(
    (category) => {
      const values = ordered.map((entry) =>
        cellValueFor(entry.answers, category.key)
      )
      const cells: ResultSummaryComparisonCell[] = values.map((value, idx) => {
        const previous = values[idx + 1]
        const changed =
          isRecordedYesNo(value) &&
          isRecordedYesNo(previous) &&
          value !== previous
        return { value, changed }
      })
      const reference = numbers.get(category.key)?.full
      return {
        key: category.key,
        label: reference ? `${reference} ${category.label}` : category.label,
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
 * Summary box content for a STRESSORS result (AS-2, AS-8, AS-9).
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
            completedBy: extras?.completedBy,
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
