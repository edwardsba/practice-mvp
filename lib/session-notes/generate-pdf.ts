import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDateTimeWithWeekday } from "@/lib/dates/format"
import { drawSections } from "@/lib/pdf/draw-sections"
import { makePdf } from "@/lib/pdf/pdf-document"
import type { SessionNoteRow } from "@/lib/session-notes/load"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { SESSION_NOTE_WORDS, sessionNoteSections } from "@/lib/session-notes/sections"

export type SessionNotePdfData = {
  practiceName: string
  note: Pick<
    SessionNoteRow,
    | "clientFirstName"
    | "clientLastName"
    | "clientDateOfBirth"
    | "sessionDate"
    | "sessionTime"
    | "practitionerNotes"
  >
  /** The results and plans it shows, as they are now or as they were when it was finalised. */
  context: SessionNoteViewContext
}

export function generateSessionNotePdf(
  { practiceName, note, context }: SessionNotePdfData,
  draft = false
): Promise<Buffer> {
  const session = `${formatDateTimeWithWeekday(note.sessionDate, note.sessionTime)}${note.sessionTime ? "" : ", time not recorded"}`

  return makePdf(
    {
      title: SESSION_NOTE_WORDS.document,
      draft,
      clientName: clientNameOnRecord({
        firstName: note.clientFirstName,
        lastName: note.clientLastName,
      }),
      dateOfBirth: note.clientDateOfBirth,
      details: [{ label: SESSION_NOTE_WORDS.session, value: session }],
      top: { kind: "record", practiceName },
    },
    (pdf) => {
      drawSections(pdf, sessionNoteSections(context, note.practitionerNotes))
      pdf.detail(
        SESSION_NOTE_WORDS.next,
        context.nextAppointment?.label ?? SESSION_NOTE_WORDS.noNext
      )
      pdf.signature({
        label: SESSION_NOTE_WORDS.signature,
        lines: [context.practitionerDisplayName],
      })
    }
  )
}
