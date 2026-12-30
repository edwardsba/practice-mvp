import { ScoreTable } from "@/components/shared/score-table"
import { sessionNoteScoreTables } from "@/lib/score-table/session-note-score-tables"
import type {
  SessionNoteAssessmentResult,
  SessionNoteAsqResult,
  SessionNoteBtpTarget,
  SessionNoteCrisisPlanInfo,
  SessionNoteNextAppointment,
} from "@/lib/session-notes/load-context"
import { documentPaperClass } from "@/lib/ui/status-colours"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"

export function SessionNoteDocument({
  clientName,
  dateOfBirth,
  sessionDate,
  sessionTime,
  therapeuticTarget,
  btpTargets,
  assessments,
  assistResult,
  mseSentence,
  asqResult,
  crisisPlan,
  practitionerNotes,
  nextAppointment,
  practitionerName,
  practitionerTitle,
}: {
  clientName: string
  dateOfBirth: string | null
  sessionDate: string
  sessionTime: string | null
  therapeuticTarget: string | null
  btpTargets: SessionNoteBtpTarget[]
  assessments: SessionNoteAssessmentResult[]
  assistResult: SessionNoteAssessmentResult | null
  mseSentence?: string | null
  asqResult: SessionNoteAsqResult
  crisisPlan: SessionNoteCrisisPlanInfo
  practitionerNotes: string | null
  nextAppointment: SessionNoteNextAppointment
  practitionerName: string
  practitionerTitle: string | null
}) {
  const practitionerLine = [practitionerTitle, practitionerName]
    .filter(Boolean)
    .join(" ")
  const tables = sessionNoteScoreTables({
    assessments,
    assistResult,
    asqResult,
    btpTargets,
  })

  return (
    <article className={`session-note-document mx-auto max-w-3xl ${documentPaperClass} text-foreground`}>
      <h2 className="text-lg font-bold">Confidential session note</h2>

      <div className="session-note-meta text-sm">
        <p>
          <span className="font-medium">Client:</span> {clientName} (DOB:{" "}
          {formatDate(dateOfBirth) || "—"})
        </p>
        <p>
          <span className="font-medium">Session:</span>{" "}
          {formatDateWithWeekday(sessionDate)}, {formatTime(sessionTime) || "—"}
        </p>
      </div>

      {mseSentence ? (
        <>
          <h3 className="session-note-label">Mental status examination</h3>
          <p className="text-sm leading-relaxed">{mseSentence}</p>
        </>
      ) : null}

      <h3 className="session-note-label">Mood assessment</h3>
      <ScoreTable table={tables.mood} />

      <h3 className="session-note-label">Risk assessment</h3>
      <ScoreTable table={tables.asq} />
      <p className="text-sm">
        Current crisis plan:{" "}
        {crisisPlan
          ? `v${crisisPlan.versionNumber}, ${formatDateWithWeekday(crisisPlan.dateOfPlan)}`
          : "—"}
      </p>

      <h3 className="session-note-label">Treatment plan progress</h3>
      <p className="text-sm">
        Therapeutic target: {therapeuticTarget || "No treatment plan"}
      </p>
      <ScoreTable table={tables.btp} />
      {tables.assist ? <ScoreTable table={tables.assist} /> : null}

      <h3 className="session-note-label">Notes</h3>
      <p className="whitespace-pre-wrap text-sm">
        {practitionerNotes?.trim() || "—"}
      </p>

      <p className="text-sm">
        <span className="italic">Next appointment</span>{" "}
        {nextAppointment?.label ?? "No upcoming appointment"}
      </p>

      <footer className="session-note-signature">
        <p className="text-sm text-muted-foreground">Practitioner signature</p>
        <div className="session-note-signature-line" />
        <p className="text-sm">{practitionerLine || "—"}</p>
      </footer>
    </article>
  )
}
