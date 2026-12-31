import { DetailLine, DetailList, ValueLink } from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { FoldingCard } from "@/components/shared/section-card"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"
import type { DocumentPage } from "@/lib/documents/kinds"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import type { SessionNoteRow } from "@/lib/session-notes/load"
import type { SessionNoteNextAppointment } from "@/lib/session-notes/load-context"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"

const words = SESSION_NOTE_WORDS

/** Who and when: the facts round a session note that aren't what it says. */
export function SessionNoteDetails({
  note,
  page,
  nextAppointment,
}: {
  note: SessionNoteRow
  page: DocumentPage
  /** Left out while writing, when it is in Before you finish. */
  nextAppointment?: SessionNoteNextAppointment
}) {
  const when = [formatDateWithWeekday(note.sessionDate), note.sessionTime ? formatTime(note.sessionTime) : null]
    .filter(Boolean)
    .join(", ")
  return (
    <FoldingCard page="/session-notes/[session_note_id]" title={words.details} summary={when}>
      <DetailList>
        <DetailLine
          label={DOCUMENT_WORDS.client}
          value={
            <ValueLink href={`/clients/${note.clientId}`}>
              {clientNameOnScreen({
                firstName: note.clientFirstName,
                preferredName: note.clientPreferredName,
                lastName: note.clientLastName,
              })}
            </ValueLink>
          }
        />
        <DetailLine label={words.kind} value={page.summary} />
        <DetailLine
          label={words.thisSession}
          value={
            note.appointmentId ? <ValueLink href={`/appointments/${note.appointmentId}`}>{when}</ValueLink> : when
          }
        />
        {nextAppointment === undefined ? null : (
          <DetailLine
            label={words.next}
            value={
              nextAppointment ? (
                <ValueLink href={`/appointments/${nextAppointment.appointmentId}`}>{nextAppointment.label}</ValueLink>
              ) : (
                <EmptyLine>{words.noNext}</EmptyLine>
              )
            }
          />
        )}
      </DetailList>
    </FoldingCard>
  )
}
