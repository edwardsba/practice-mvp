/** The score tables in a report, for its preview and its PDF alike (DP-8). */

import { formatScore } from "@/lib/assessments/format-score"
import { formatDate } from "@/lib/dates/format"
import {
  getAsqResultsFromSnapshot,
  getAssistResultsFromSnapshot,
  getBtpResultsFromSnapshot,
  getGad7ResultsFromSnapshot,
  getPhq9ResultsFromSnapshot,
  type ReportResultRow,
  type ReportSnapshot,
} from "@/lib/reports/snapshot"
import {
  SCORE_WORDS,
  scoreTableText,
  type ScoreTableColumn,
  type ScoreTableData,
  type ScoreTableRow,
} from "@/lib/score-table/score-table"

const DATE_AND_SCORE: readonly ScoreTableColumn[] = [
  { label: SCORE_WORDS.date, share: 95 },
  { label: SCORE_WORDS.score, share: 65 },
]
const MOOD_COLUMNS: readonly ScoreTableColumn[] = [
  ...DATE_AND_SCORE,
  { label: SCORE_WORDS.severity, share: 200 },
  { label: SCORE_WORDS.impairment, share: 135 },
]

function outcomeColumns(label: string): readonly ScoreTableColumn[] {
  return [...DATE_AND_SCORE, { label, share: 335 }]
}

function resultRows(
  results: ReportResultRow[],
  outcomes: (result: ReportResultRow) => Array<string | null | undefined>
): ScoreTableRow[] {
  return results.map((result) => ({
    key: result.assessmentResultId,
    cells: [
      formatDate(result.date),
      formatScore(result.score, result.maxScore),
      ...outcomes(result).map(scoreTableText),
    ],
  }))
}

const moodOutcomes = (result: ReportResultRow) => [
  result.severity,
  result.functionalImpairmentLabel,
]

export type ReportScoreTables = {
  /** PHQ-9, GAD-7, and the ASSIST when this report includes it. */
  mood: ScoreTableData[]
  asq: ScoreTableData
  /** One for each behavioural target. */
  btp: ScoreTableData[]
  btpEmpty: string
}

export function reportScoreTables(snapshot: ReportSnapshot): ReportScoreTables {
  const byTarget = new Map<string, ScoreTableRow[]>()
  for (const result of getBtpResultsFromSnapshot(snapshot)) {
    for (const target of result.targets) {
      const rows = byTarget.get(target.target) ?? []
      rows.push({
        key: `${result.assessmentResultId}-${rows.length}`,
        cells: [
          formatDate(result.date),
          formatScore(target.score, target.maxScore),
          scoreTableText(target.ratingLabel),
        ],
      })
      byTarget.set(target.target, rows)
    }
  }

  const btpEmpty = "No behavioural target results in this period."
  const phq9: ScoreTableData = {
    title: "Patient Health Questionnaire 9 (PHQ-9) results",
    columns: MOOD_COLUMNS,
    rows: resultRows(getPhq9ResultsFromSnapshot(snapshot), moodOutcomes),
    empty: "No PHQ-9 results in this period.",
  }
  const gad7: ScoreTableData = {
    title: "Generalised Anxiety Disorder 7 (GAD-7) results",
    columns: MOOD_COLUMNS,
    rows: resultRows(getGad7ResultsFromSnapshot(snapshot), moodOutcomes),
    empty: "No GAD-7 results in this period.",
  }
  const assist: ScoreTableData = {
    title:
      "Alcohol, Smoking and Substance Involvement Screening Test (ASSIST) results",
    columns: outcomeColumns(SCORE_WORDS.riskLevel),
    rows: resultRows(getAssistResultsFromSnapshot(snapshot), (result) => [
      result.severity,
    ]),
    empty: "No ASSIST results in this period.",
  }

  return {
    // The one place that decides whether a report shows the ASSIST.
    mood: [phq9, gad7, ...(snapshot.assistEnabled ? [assist] : [])],
    asq: {
      title: "Ask Suicide-Screening Questions (ASQ) results",
      columns: outcomeColumns(SCORE_WORDS.screenOutcome),
      rows: resultRows(getAsqResultsFromSnapshot(snapshot), (result) => [
        result.acuteRiskRating,
      ]),
      empty: "No ASQ results in this period.",
    },
    btp: [...byTarget].map(([title, rows]) => ({
      title,
      columns: outcomeColumns(SCORE_WORDS.rating),
      rows,
      empty: btpEmpty,
    })),
    btpEmpty,
  }
}
