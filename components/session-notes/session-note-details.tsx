import { AppointmentSummary } from "@/components/appointments/appointment-funding"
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
import { panelHref } from "@/lib/navigation/panel-url"
import { formatAppointmentWhen } from "@/lib/session-notes/format"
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
  address,
  nextAppointment,
  addAppointmentHref,
}: {
  listPage: PageRegistryKey
  note: SessionNoteRow
  page: DocumentPage
  practiceId: string
  /** This page, for an appointment to open over in the side panel. */
  address: string
  nextAppointment: SessionNoteNextAppointment
  /** Left out when the note is only being read. */
  addAppointmentHref?: string
}) {
  const appointment = note.appointmentId ? await loadAppointmentForPractice(note.appointmentId, practiceId) : null
  const when = [formatDateWithWeekday(note.sessionDate), note.sessionTime ? formatTime(note.sessionTime) : null]
    .filter(Boolean)
    .join(", ")
  const [path, current] = address.split("?") as [string, string?]
  const opens = (id: string) => panelHref(path, "appointment", { id, current })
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
        {appointment ? null : <DetailLine label={words.thisSession} value={when} />}
      </DetailList>
      {appointment ? (
        <CardGroup title={words.thisAppointment}>
          <AppointmentSummary
            row={{
              id: appointment.appointmentId,
              when: formatAppointmentWhen(appointment.appointmentDate, appointment.appointmentTime),
              about: appointment.appointmentTypeNickname ?? null,
              appointment,
            }}
            page={listPage}
            href={opens(appointment.appointmentId)}
          />
        </CardGroup>
      ) : null}
      <CardGroup title={words.next}>
        {nextAppointment ? (
          <AppointmentSummary
            row={{ id: nextAppointment.appointmentId, when: nextAppointment.when, about: nextAppointment.where }}
            page={listPage}
            href={opens(nextAppointment.appointmentId)}
          />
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
