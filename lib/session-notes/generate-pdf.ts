import type {
  SessionNoteAssessmentResult,
  SessionNoteAsqResult,
  SessionNoteBtpTarget,
  SessionNoteCrisisPlanInfo,
  SessionNoteNextAppointment,
} from "@/lib/session-notes/load-context"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"
import { makePdf } from "@/lib/pdf/pdf-document"
import { sessionNoteScoreTables } from "@/lib/score-table/session-note-score-tables"

export type SessionNotePdfData = {
  practiceName: string
  clientId: string
  clientName: string
  dateOfBirth: string | null
  sessionDate: string
  sessionTime: string | null
  therapeuticTarget: string | null
  btpTargets: SessionNoteBtpTarget[]
  assessments: SessionNoteAssessmentResult[]
  assistResult: SessionNoteAssessmentResult | null
  mseSentence: string | null
  asqResult: SessionNoteAsqResult
  crisisPlan: SessionNoteCrisisPlanInfo
  practitionerNotes: string | null
  nextAppointment: SessionNoteNextAppointment
  practitionerName: string
  practitionerTitle: string | null
  practitionerDisplayName: string
}

export function generateSessionNotePdf(
  data: SessionNotePdfData,
  draft = false
): Promise<Buffer> {
  const tables = sessionNoteScoreTables(data)
  const session = `${formatDateWithWeekday(data.sessionDate)}, ${formatTime(data.sessionTime) || "time not recorded"}`

  return makePdf(
    {
      title: "Confidential Session Note",
      draft,
      clientName: data.clientName,
      dateOfBirth: data.dateOfBirth,
      details: [{ label: "Session", value: session }],
      top: { kind: "record", practiceName: data.practiceName },
    },
    (pdf) => {
      // Above the measures and risk, matching the page's order.
      if (data.mseSentence) {
        pdf.heading("Mental Status Examination")
        pdf.text(data.mseSentence)
      }

      pdf.heading("Mood Assessment")
      pdf.table(tables.mood)

      pdf.heading("Risk Assessment")
      pdf.table(tables.asq)
      pdf.detail(
        "Current crisis plan",
        data.crisisPlan
          ? `v${data.crisisPlan.versionNumber}, ${formatDateWithWeekday(data.crisisPlan.dateOfPlan)}`
          : null
      )

      pdf.heading("Treatment Plan Progress")
      pdf.detail("Therapeutic target", data.therapeuticTarget || "No treatment plan")
      pdf.table(tables.btp)
      if (tables.assist) pdf.table(tables.assist)

      pdf.heading("Notes")
      pdf.text(data.practitionerNotes?.trim())

      pdf.detail("Next Appointment", data.nextAppointment?.label ?? "No upcoming appointment")
      pdf.signature({
        label: "Practitioner signature",
        lines: [data.practitionerDisplayName],
      })
    }
  )
}
