import { AppointmentClaim, AppointmentFees } from "@/components/appointments/appointment-funding"
import { AddButton } from "@/components/shared/buttons"
import { DetailLine, DetailList, ValueLink } from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { CardGroup, SectionCard } from "@/components/shared/section-card"
import { loadAppointmentForPractice } from "@/lib/appointments/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"
import type { DocumentPage } from "@/lib/documents/kinds"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import type { SessionNoteRow } from "@/lib/session-notes/load"
import type { SessionNoteNextAppointment } from "@/lib/session-notes/load-context"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"

const words = SESSION_NOTE_WORDS

/** Who, when, what it costs and who pays, and when they are next seen. */
export async function SessionNoteDetails({
  listPage,
  note,
  page,
  practiceId,
  nextAppointment,
  addAppointmentHref,
}: {
  listPage: PageRegistryKey
  note: SessionNoteRow
  page: DocumentPage
  practiceId: string
  nextAppointment: SessionNoteNextAppointment
  /** Left out when the note is only being read. */
  addAppointmentHref?: string
}) {
  const appointment = note.appointmentId ? await loadAppointmentForPractice(note.appointmentId, practiceId) : null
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
      </DetailList>
      {appointment ? (
        <>
          <CardGroup title={words.fees}>
            <AppointmentFees appointment={appointment} page={listPage} />
          </CardGroup>
          <CardGroup title={words.claim}>
            <AppointmentClaim appointment={appointment} page={listPage} />
          </CardGroup>
        </>
      ) : null}
      <CardGroup title={words.next}>
        {nextAppointment ? (
          <p className="text-sm">
            <ValueLink href={`/appointments/${nextAppointment.appointmentId}`}>{nextAppointment.label}</ValueLink>
          </p>
        ) : (
          <EmptyLine>{words.noNext}</EmptyLine>
        )}
        {!nextAppointment && addAppointmentHref ? (
          <AddButton href={addAppointmentHref}>+ Add appointment</AddButton>
        ) : null}
      </CardGroup>
    </SectionCard>
  )
}
