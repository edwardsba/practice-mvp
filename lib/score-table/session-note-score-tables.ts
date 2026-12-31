/** The score tables in a session note, for its document and its PDF alike (DP-8). */

import { formatScore } from "@/lib/assessments/format-score"
import { ASQ_MAX_SCORE, BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"
import {
  SCORE_WORDS,
  scoreTableText,
  type ScoreTableColumn,
  type ScoreTableData,
} from "@/lib/score-table/score-table"
import { notCompletedThisSession, noTargetsThisSession } from "@/lib/ui/message-words"

const NOT_THIS_SESSION = notCompletedThisSession()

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
  return [first, { label: SCORE_WORDS.score, share: score }, ...rest]
}

export function sessionNoteScoreTables(note: SessionNoteScores): {
  mood: ScoreTableData
  asq: ScoreTableData
  btp: ScoreTableData
  /** Left out when the client's plan doesn't include the ASSIST. */
  assist: ScoreTableData | null
} {
  return {
    mood: {
      title: null,
      columns: columns(
        { label: SCORE_WORDS.assessment, share: 90 },
        55,
        { label: SCORE_WORDS.severity, share: 210 },
        { label: SCORE_WORDS.impairment, share: 140 }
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
      empty: NOT_THIS_SESSION,
    },
    asq: {
      title: null,
      columns: columns({ label: SCORE_WORDS.assessment, share: 110 }, 110, {
        label: SCORE_WORDS.screenOutcome,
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
      empty: NOT_THIS_SESSION,
    },
    btp: {
      title: null,
      columns: columns({ label: SCORE_WORDS.target, share: 245 }, 100, {
        label: SCORE_WORDS.rating,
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
      empty: noTargetsThisSession(),
    },
    assist: note.assistResult
      ? {
          title: null,
          columns: columns({ label: SCORE_WORDS.assessment, share: 165 }, 165, {
            label: SCORE_WORDS.riskLevel,
            share: 165,
          }),
          rows: [
            {
              key: "ASSIST",
              cells: [
                "ASSIST",
                note.assistResult.assessmentResultId
                  ? formatScore(note.assistResult.score, note.assistResult.maxScore)
                  : NOT_THIS_SESSION,
                scoreTableText(note.assistResult.severity),
              ],
            },
          ],
          empty: NOT_THIS_SESSION,
        }
      : null,
  }
}
