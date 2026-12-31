import { CRISIS_PLAN_LINE, crisisPlanLine } from "@/lib/crisis-plans/sections"
import { formatDateTime } from "@/lib/dates/format"
import type { DocumentSection } from "@/lib/documents/sections"
import { sessionNoteScoreTables } from "@/lib/score-table/session-note-score-tables"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { noTreatmentPlan } from "@/lib/ui/message-words"

/** Every heading and label of a session note: its page and its PDF (DP-13). */
export const SESSION_NOTE_WORDS = {
  document: "Confidential session note",
  mse: "Mental status examination",
  lramp: "LRAMP",
  mood: "Mood assessment",
  risk: "Risk assessment",
  progress: "Treatment plan progress",
  target: "Therapeutic target",
  notes: "Practitioner notes",
  session: "Session",
  next: "Next appointment",
  signature: "Practitioner signature",
  noNext: "No upcoming appointment",
  // Only on the page. The PDF keeps its own sections.
  moodNow: "Mood",
  btp: "BTP",
  impairment: "Functional impairment",
  targets: "Therapeutic targets",
  treatmentPlan: "Treatment plan",
  riskNow: "Risk",
  last: "Last session's note",
  mentalState: "Mental state",
  assessment: "Assessment",
  result: "Result",
  finish: "Before you finish",
  funding: "Referrals and funding",
  details: "Details",
  kind: "Session note",
  thisSession: "This session",
} as const

/** When the LRAMP was done, as its card and the PDF say it. */
export function lrampCompleted(lramp: NonNullable<SessionNoteViewContext["lrampInstance"]>): string {
  const when = formatDateTime(lramp.submittedAt ?? lramp.assessmentDate)
  return when ? `Completed ${when}` : "Completed"
}

/** What the PDF says. The page shows the same facts under the same words, with its links and buttons. */
export function sessionNoteSections(
  context: SessionNoteViewContext,
  practitionerNotes: string | null
): DocumentSection[] {
  const words = SESSION_NOTE_WORDS
  const tables = sessionNoteScoreTables(context)
  const { lrampInstance: lramp, treatmentPlan } = context
  const mse = context.mseInstance?.sentence
  return [
    // The MSE and the LRAMP are left out when they weren't done this session.
    ...(mse ? [{ title: words.mse, blocks: [{ kind: "text" as const, value: mse }] }] : []),
    ...(lramp
      ? [
          {
            title: words.lramp,
            blocks: [
              {
                kind: "text" as const,
                value: [lrampCompleted(lramp), lramp.summaryLine].filter(Boolean).join("\n"),
              },
            ],
          },
        ]
      : []),
    { title: words.mood, blocks: [{ kind: "table", table: tables.mood }] },
    {
      title: words.risk,
      blocks: [
        { kind: "table", table: tables.asq },
        {
          kind: "detail",
          label: CRISIS_PLAN_LINE.label,
          value: crisisPlanLine(context.crisisPlan),
          empty: CRISIS_PLAN_LINE.empty,
        },
      ],
    },
    {
      title: words.progress,
      blocks: [
        {
          kind: "detail",
          label: words.target,
          value: treatmentPlan?.therapeuticTarget,
          empty: treatmentPlan ? undefined : noTreatmentPlan(),
        },
        { kind: "table", table: tables.btp },
        ...(tables.assist ? [{ kind: "table" as const, table: tables.assist }] : []),
      ],
    },
    { title: words.notes, blocks: [{ kind: "text", value: practitionerNotes }] },
  ]
}
