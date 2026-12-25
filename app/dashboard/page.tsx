import Link from "next/link"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { psqListStatus } from "@/lib/session-notes/format"
import { PSQ_STATUS_CONFIG } from "@/lib/status"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  formatAppointmentTime,
  formatClientNameLastFirst,
} from "@/lib/appointments/format"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { requirePractitionerContext } from "@/lib/auth"
import { formatCalendarPeriodLabel } from "@/lib/calendar/dates"
import {
  countActiveClientsWithoutUpcomingAppointment,
  countAppointmentsMissingFinalisedNote,
  countOutstandingReports,
  loadTodaysAppointments,
} from "@/lib/dashboard/load"
import { todayDateString } from "@/lib/dates/practice-time"

export default async function DashboardPage() {
  const context = await requirePractitionerContext()

  const [
    todaysAppointments,
    outstandingReportsCount,
    missingNotesCount,
    clientsWithoutAppointmentCount,
    profile,
  ] = await Promise.all([
    loadTodaysAppointments(context.practiceId),
    countOutstandingReports(context.practiceId),
    countAppointmentsMissingFinalisedNote(context.practiceId),
    countActiveClientsWithoutUpcomingAppointment(context.practiceId),
    getPractitionerProfile(),
  ])

  const firstNameForGreeting = profile?.preferredName?.trim() || profile?.firstName?.trim()
  const welcomeHeading = firstNameForGreeting
    ? `Welcome, ${firstNameForGreeting}`
    : "Welcome"

  return (
    <AppShell>
      <PageHeader page="/dashboard" title={welcomeHeading} />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s appointments</CardTitle>
            <p className="text-sm text-muted-foreground">
              {formatCalendarPeriodLabel("day", todayDateString())}
            </p>
          </CardHeader>
          <CardContent>
            <RecordList
              page="/dashboard"
              empty="No appointments scheduled today."
              columns={[
                { id: "time", label: "Time", part: "name" },
                { id: "client", label: "Client", part: "name" },
                { id: "location", label: "Location", part: "fact" },
                { id: "psq", label: "PSQ", part: "status" },
              ]}
              items={todaysAppointments.map((appt) => ({
                key: appt.appointmentId,
                href: `/appointments/${appt.appointmentId}`,
                cells: {
                  time: formatAppointmentTime(appt.appointmentTime),
                  client: formatClientNameLastFirst(
                    appt.clientFirstName,
                    appt.clientLastName
                  ),
                  location:
                    appt.mode === "online"
                      ? "Online"
                      : resolveAppointmentLocationText(
                          appt.location,
                          appt.practiceLocationNickname,
                          appt.practiceAddress,
                          appt.practiceName
                        ),
                  psq: (() => {
                    const status = psqListStatus(appt.preSessionBatterySentAt, appt.psqBatteryStatus)
                    return status ? { status, statusMap: PSQ_STATUS_CONFIG } : null
                  })(),
                },
              }))}
            />
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Outstanding reports</CardTitle>
            </CardHeader>
            <CardContent>
              {outstandingReportsCount === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No outstanding reports.
                </p>
              ) : (
                <Link
                  href="/funding/approvals"
                  className="text-sm text-primary hover:underline"
                >
                  {outstandingReportsCount} outstanding{" "}
                  {outstandingReportsCount === 1 ? "report" : "reports"} →
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Session notes</CardTitle>
            </CardHeader>
            <CardContent>
              {missingNotesCount === 0 ? (
                <p className="text-sm text-muted-foreground">
                  All completed appointments have a finalised session note.
                </p>
              ) : (
                <Link
                  href="/appointments?filter=past"
                  className="text-sm text-primary hover:underline"
                >
                  {missingNotesCount} completed{" "}
                  {missingNotesCount === 1 ? "appointment" : "appointments"}{" "}
                  without a finalised session note →
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Clients without an appointment</CardTitle>
            </CardHeader>
            <CardContent>
              {clientsWithoutAppointmentCount === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Every active client has an upcoming appointment.
                </p>
              ) : (
                <Link
                  href="/clients"
                  className="text-sm text-primary hover:underline"
                >
                  {clientsWithoutAppointmentCount} active{" "}
                  {clientsWithoutAppointmentCount === 1 ? "client" : "clients"}{" "}
                  with no upcoming appointment →
                </Link>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}
