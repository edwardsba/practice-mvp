import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { and, eq } from "drizzle-orm"

import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { clients } from "@/db/schema"
import {
  APPOINTMENT_MODE_LABELS,
  type AppointmentMode,
} from "@/lib/appointments/constants"
import {
  formatAppointmentDate,
  formatAppointmentTime,
} from "@/lib/appointments/format"
import { loadAppointmentsForClient } from "@/lib/appointments/load"
import { newAppointmentPanelHref } from "@/lib/appointments/panel-url"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import {
  APPOINTMENT_STATUS_CONFIG,
  SESSION_NOTE_STATUS_CONFIG,
} from "@/lib/status"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function ClientAppointmentsPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true),
      ),
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const appointments = await loadAppointmentsForClient(
    clientId,
    context.practiceId,
  )
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const returnTo = `/clients/${clientId}/appointments`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/appointments">
        <PageHeader
          page="/clients/[client_id]/appointments"
          data={{ clientId, clientName }}
          kicker="Appointments"
          title={clientName}
          summary={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"}`}
          action={
            <Button asChild>
              <Link
                href={newAppointmentPanelHref(
                  `/clients/${clientId}/appointments`,
                  undefined,
                  { clientId },
                )}
              >
                Add appointment
              </Link>
            </Button>
          }
        />

        <RecordList
          page="/clients/[client_id]/appointments"
          empty="No appointments scheduled."
          columns={[
            { id: "date", label: "Date", part: "name" },
            { id: "time", label: "Time", part: "name" },
            { id: "status", label: "Status", part: "status" },
            { id: "note", label: "Session note", part: "second-status" },
            { id: "funding", label: "Funding approval", part: "hidden" },
            { id: "mode", label: "Mode", part: "fact" },
          ]}
          items={appointments.map((appointment) => ({
            key: appointment.appointmentId,
            href: `/appointments/${appointment.appointmentId}`,
            cells: {
              date: formatAppointmentDate(appointment.appointmentDate),
              time: formatAppointmentTime(appointment.appointmentTime),
              status: {
                status: appointment.status,
                statusMap: APPOINTMENT_STATUS_CONFIG,
              },
              note: appointment.sessionNoteStatus
                ? {
                    status: appointment.sessionNoteStatus,
                    statusMap: SESSION_NOTE_STATUS_CONFIG,
                  }
                : null,
              funding: appointment.approvalTypeName ?? "—",
              mode:
                appointment.mode in APPOINTMENT_MODE_LABELS
                  ? APPOINTMENT_MODE_LABELS[appointment.mode as AppointmentMode]
                  : appointment.mode,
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
