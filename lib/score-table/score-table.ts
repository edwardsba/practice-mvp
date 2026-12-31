/**
 * One table of scores (DP-8): its words, columns and rows. The screen
 * (ScoreTable) and the PDF (drawScoreTable) both draw this, so a table can't
 * say one thing on the page and another in the PDF.
 */

export type ScoreTableColumn = {
  label: string
  /** Share of the page width in a PDF. A screen sizes its own columns. */
  share: number
}

export type ScoreTableRow = {
  key: string
  /** One for each column, in order. */
  cells: string[]
  /** On a page, the first cell opens this. A PDF has no links. */
  href?: string
}

export type ScoreTableData = {
  /** Small heading over the table, or none when the page already names it. */
  title: string | null
  columns: readonly ScoreTableColumn[]
  rows: ScoreTableRow[]
  /** Said in place of the table when it has no rows. */
  empty: string
}

/** Stored words, or a dash when there are none. */
export function scoreTableText(value: string | null | undefined): string {
  return value?.trim() ? value : "—"
}

/** What a column of scores is headed, on a page and in a PDF alike (DP-13). */
export const SCORE_WORDS = {
  assessment: "Assessment",
  date: "Date",
  score: "Score",
  severity: "Severity",
  impairment: "Functional impairment",
  screenOutcome: "Screen outcome",
  riskLevel: "Risk level",
  target: "Behavioural target",
  rating: "Rating",
  last: "Last",
  now: "Now",
} as const
