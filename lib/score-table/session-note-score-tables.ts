/** The score tables in a session note, for its document and its PDF alike (DP-8). */

import { formatScore } from "@/lib/assessments/format-score"
import { ASQ_MAX_SCORE, BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"
import {
  scoreTableText,
  type ScoreTableColumn,
  type ScoreTableData,
} from "@/lib/score-table/score-table"

type AssessmentScore = {
  code: string
  name: string
  assessmentResultId: string | null
  score: number | null
  maxScore: number | null
  severity: string | null
  functionalImpairmentLabel: string | null
}

export type SessionNoteScores = {
  assessments: AssessmentScore[]
  assistResult: AssessmentScore | null
  asqResult: { score: number; acuteRiskRating: string | null } | null
  btpTargets: Array<{ target: string; score: number; ratingLabel: string }>
}

function columns(
  first: ScoreTableColumn,
  score: number,
  ...rest: ScoreTableColumn[]
): readonly ScoreTableColumn[] {
  return [first, { label: "Score", share: score }, ...rest]
}

export function sessionNoteScoreTables(note: SessionNoteScores): {
  mood: ScoreTableData
  asq: ScoreTableData
  btp: ScoreTableData
  /** Left out when the ASSIST wasn't done this session. */
  assist: ScoreTableData | null
} {
  return {
    mood: {
      title: null,
      columns: columns(
        { label: "Assessment", share: 90 },
        55,
        { label: "Rating", share: 210 },
        { label: "Functional impairment", share: 140 }
      ),
      rows: note.assessments
        .filter((result) => result.assessmentResultId)
        .map((result) => ({
          key: result.code,
          cells: [
            result.name,
            formatScore(result.score, result.maxScore),
            scoreTableText(result.severity),
            scoreTableText(result.functionalImpairmentLabel),
          ],
        })),
      empty: "No objective measures completed this session.",
    },
    asq: {
      title: null,
      columns: columns({ label: "Assessment", share: 110 }, 110, {
        label: "Rating",
        share: 275,
      }),
      rows: note.asqResult
        ? [
            {
              key: "ASQ",
              cells: [
                "ASQ",
                formatScore(note.asqResult.score, ASQ_MAX_SCORE),
                scoreTableText(note.asqResult.acuteRiskRating),
              ],
            },
          ]
        : [],
      empty: "No ASQ administered this session.",
    },
    btp: {
      title: null,
      columns: columns({ label: "Behavioural target", share: 245 }, 100, {
        label: "Rating",
        share: 150,
      }),
      rows: note.btpTargets.map((row, index) => ({
        key: String(index),
        cells: [
          row.target,
          formatScore(row.score, BTP_MAX_SCORE),
          scoreTableText(row.ratingLabel),
        ],
      })),
      empty: "No behavioural target results for this session.",
    },
    assist: note.assistResult
      ? {
          title: null,
          columns: columns({ label: "Assessment", share: 165 }, 165, {
            label: "Risk level",
            share: 165,
          }),
          rows: [
            {
              key: "ASSIST",
              cells: [
                "ASSIST",
                formatScore(note.assistResult.score, note.assistResult.maxScore),
                scoreTableText(note.assistResult.severity),
              ],
            },
          ],
          empty: "No ASSIST results for this session.",
        }
      : null,
  }
}
