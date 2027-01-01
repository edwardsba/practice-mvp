import { notFound } from "next/navigation"

import { AppointmentDetails } from "@/components/appointments/appointment-details"
import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getAppointmentDetails } from "@/lib/actions/appointments"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateTimeWithWeekday } from "@/lib/dates/format"
import { panelHref } from "@/lib/navigation/panel-url"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { asTyped } from "@/lib/ui/title-words"

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointment_id: string }>
  searchParams: Promise<{ promptPreSession?: string }>
}) {
  const { appointment_id: appointmentId } = await params
  const { promptPreSession } = await searchParams
  const details = await getAppointmentDetails(appointmentId)

  if (!details) {
    notFound()
  }

  const { appointment, linkedSessionNote } = details

  return (
    <AppShell>
      <PageBody page="/appointments/[appointment_id]">
        <PageHeader
          page="/appointments/[appointment_id]"
          data={{
            clientId: appointment.clientId,
            appointmentId,
            appointmentDate: appointment.appointmentDate,
          }}
          kicker="Appointment"
          title={asTyped(clientNameOnScreen({
            firstName: appointment.clientFirstName,
            preferredName: appointment.clientPreferredName,
            lastName: appointment.clientLastName,
          }))}
          summary={formatDateTimeWithWeekday(appointment.appointmentDate, appointment.appointmentTime)}
          action={
            <ButtonRow
              main={
                linkedSessionNote ? (
                  <Button kind="main" href={`/session-notes/${linkedSessionNote.sessionNoteId}`}>
                    View session note
                  </Button>
                ) : (
                  <Button kind="main" href={newSessionNoteHref(appointment.clientId, { appointmentId })}>
                    + Add session note
                  </Button>
                )
              }
            />
          }
        />
        <AppointmentDetails
          key={appointmentId}
          details={details}
          page="/appointments/[appointment_id]"
          autoOpenPreSession={promptPreSession === "1" && !details.isFirstAppointment}
          editHref={panelHref(`/appointments/${appointmentId}`, "edit-appointment", { id: appointmentId })}
        />
      </PageBody>
    </AppShell>
  )
}
