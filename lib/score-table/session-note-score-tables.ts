/** The score tables in a session note, for its document and its PDF alike (DP-8). */

import { formatScore } from "@/lib/assessments/format-score"
import { ASQ_MAX_SCORE, BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"
import {
  SCORE_WORDS,
  scoreTableText,
  type ScoreTableColumn,
  type ScoreTableData,
} from "@/lib/score-table/score-table"
import type { SessionNoteProgress } from "@/lib/session-notes/load-context"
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

const thenAndNow = (label: string) =>
  [
    { label, share: 200 },
    { label: SCORE_WORDS.last, share: 95 },
    { label: SCORE_WORDS.now, share: 200 },
  ] as const

/** The scores on the session note's page: last time beside this time, each opening its result. */
export function sessionNotePageTables(
  note: SessionNoteScores & { progress?: SessionNoteProgress },
  /** Where a score's name goes: its result, or adding one that isn't done. */
  hrefOf: (code: string, assessmentResultId: string | null) => string | undefined
): { mood: ScoreTableData; targets: ScoreTableData; assist: ScoreTableData | null } {
  const last = note.progress?.last ?? {}
  const scored = (result: AssessmentScore) => ({
    key: result.code,
    href: hrefOf(result.code, result.assessmentResultId),
    cells: [
      result.name,
      formatScore(last[result.code]?.score, last[result.code]?.maxScore),
      [formatScore(result.score, result.maxScore), result.severity].filter(Boolean).join(" · "),
    ],
  })
  // A note finalised before the page showed the last time has only its own ratings.
  const targets = note.progress?.targets ?? note.btpTargets.map((row) => ({ target: row.target, last: null, now: row.score }))
  return {
    mood: {
      title: null,
      columns: thenAndNow(SCORE_WORDS.assessment),
      rows: note.assessments.map(scored),
      empty: NOT_THIS_SESSION,
    },
    targets: {
      title: null,
      columns: thenAndNow(SCORE_WORDS.target),
      rows: targets.map((row, index) => ({
        key: String(index),
        cells: [
          row.target,
          formatScore(row.last, BTP_MAX_SCORE),
          row.now == null
            ? formatScore(null)
            : `${formatScore(row.now, BTP_MAX_SCORE)} · ${note.btpTargets[index]?.ratingLabel ?? ""}`,
        ],
      })),
      empty: noTargetsThisSession(),
    },
    assist: note.assistResult
      ? {
          title: null,
          columns: thenAndNow(SCORE_WORDS.assessment),
          rows: [scored(note.assistResult)],
          empty: NOT_THIS_SESSION,
        }
      : null,
  }
}
