import { Suspense } from "react"

import { AppointmentsFilter } from "@/app/appointments/appointments-filter"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { TestAutomationsButton } from "@/app/appointments/test-automations-button"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { emptyList } from "@/lib/ui/message-words"
import {
  APPOINTMENT_FILTER_VALUES,
  type AppointmentFilter,
} from "@/lib/appointments/constants"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { loadAppointmentsForPractice } from "@/lib/appointments/load"
import { newAppointmentPanelHref } from "@/lib/appointments/panel-url"
import { requirePractitionerContext } from "@/lib/auth"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { APPOINTMENT_STATUS_CONFIG } from "@/lib/status"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"

function parseFilter(value: string | undefined): AppointmentFilter {
  if (value && APPOINTMENT_FILTER_VALUES.includes(value as AppointmentFilter)) {
    return value as AppointmentFilter
  }
  return "all"
}

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter: filterParam } = await searchParams
  const filter = parseFilter(filterParam)
  const context = await requirePractitionerContext()
  const appointments = await loadAppointmentsForPractice(
    context.practiceId,
    filter,
  )

  return (
    <AppShell>
      <PageBody page="/appointments">
        <PageHeader
          page="/appointments"
          title="Appointments"
          action={
            <ButtonRow main={<Button kind="main" href={newAppointmentPanelHref("/appointments")}>+ Add appointment</Button>} />
          }
        />

        <div className="mb-6 flex items-center justify-between gap-4">
          <AppointmentsFilter currentFilter={filter} />
          <div className="flex items-center gap-3">
            {process.env.NODE_ENV === "development" ? (
              <TestAutomationsButton />
            ) : null}
          </div>
        </div>

        <RecordList
          page="/appointments"
          empty={emptyList("appointments scheduled", { yet: false })}
          columns={[
            { id: "client", label: "Client", part: "name" },
            { id: "date", label: "Date", part: "fact" },
            { id: "time", label: "Time", part: "fact" },
            { id: "status", label: "Status", part: "status" },
            { id: "note", label: "Session note", part: "second-status" },
            { id: "duration", label: "Duration", part: "fact" },
            { id: "location", label: "Location", part: "hidden" },
          ]}
          items={appointments.map((appointment) => ({
            key: appointment.appointmentId,
            href: `/appointments/${appointment.appointmentId}`,
            cells: {
              client: clientNameOnScreen({
                firstName: appointment.clientFirstName,
                preferredName: appointment.clientPreferredName,
                lastName: appointment.clientLastName,
              }),
              date: formatDateWithWeekday(appointment.appointmentDate),
              time: formatTime(appointment.appointmentTime),
              status: {
                status: appointment.status,
                statusMap: APPOINTMENT_STATUS_CONFIG,
              },
              note: appointment.sessionNoteStatus
                ? {
                    status: appointment.sessionNoteStatus,
                    statusMap: DOCUMENT_STATUS_CONFIG,
                  }
                : null,
              duration: formatAppointmentDuration(appointment.durationMinutes),
              location:
                appointment.mode === "online"
                  ? "Online"
                  : resolveAppointmentLocationText(
                      appointment.location,
                      appointment.practiceLocationNickname ?? null,
                      appointment.practiceAddress ?? null,
                      appointment.practiceName ?? "",
                    ),
            },
          }))}
        />
        <Suspense fallback={null}>
          <AppointmentPanelHost practiceId={context.practiceId} />
        </Suspense>
      </PageBody>
    </AppShell>
  )
}
