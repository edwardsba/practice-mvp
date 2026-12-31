import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import { ResendBatteryButton } from "@/components/session-notes/resend-battery-button"
import { AddButton } from "@/components/shared/buttons"
import { DetailLine, DetailList, ValueLink } from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { SectionCard } from "@/components/shared/section-card"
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
  addAppointmentHref,
  canResend,
}: {
  note: SessionNoteRow
  page: DocumentPage
  nextAppointment: SessionNoteNextAppointment
  addAppointmentHref: string
  /** The questionnaire was sent and isn't all back. */
  canResend: boolean
}) {
  const when = [formatDateWithWeekday(note.sessionDate), note.sessionTime ? formatTime(note.sessionTime) : null]
    .filter(Boolean)
    .join(", ")
  return (
    <SectionCard title={words.details} screenOnly>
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
        <DetailLine
          label={words.questionnaire}
          value={
            <PsqStatusBadge
              sentAt={note.preSessionBatterySentAt}
              psqBatteryStatus={note.psqBatteryStatus}
              empty="not-recorded"
            />
          }
        />
      </DetailList>
      {nextAppointment ? null : <AddButton href={addAppointmentHref}>+ Add appointment</AddButton>}
      {canResend && note.appointmentId ? <ResendBatteryButton appointmentId={note.appointmentId} /> : null}
    </SectionCard>
  )
}
