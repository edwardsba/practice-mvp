import { EmptyLine } from "@/components/shared/messages"
import { Link } from "@/components/shared/page-link"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { AppShell } from "@/components/app-shell"
import { CardCornerLink } from "@/components/shared/card-corner"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { psqListStatus } from "@/lib/session-notes/format"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { requirePractitionerContext } from "@/lib/auth"
import { formatCalendarPeriodLabel } from "@/lib/calendar/dates"
import { emptyList } from "@/lib/ui/message-words"
import {
  countActiveClientsWithoutUpcomingAppointment,
  countAppointmentsMissingFinalisedNote,
  countOutstandingReports,
  loadTodaysAppointments,
} from "@/lib/dashboard/load"
import { loadNotices } from "@/lib/onboarding/notices"
import { todayDateString } from "@/lib/dates/practice-time"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatTime } from "@/lib/dates/format"
import { asTyped } from "@/lib/ui/title-words"

export default async function DashboardPage() {
  const context = await requirePractitionerContext()

  const [
    todaysAppointments,
    outstandingReportsCount,
    missingNotesCount,
    clientsWithoutAppointmentCount,
    profile,
    notices,
  ] = await Promise.all([
    loadTodaysAppointments(context.practiceId),
    countOutstandingReports(context.practiceId),
    countAppointmentsMissingFinalisedNote(context.practiceId),
    countActiveClientsWithoutUpcomingAppointment(context.practiceId),
    getPractitionerProfile(),
    loadNotices(context.practiceId),
  ])

  const firstNameForGreeting =
    profile?.preferredName?.trim() || profile?.firstName?.trim()
  const welcomeHeading = firstNameForGreeting
    ? `Welcome, ${firstNameForGreeting}`
    : "Welcome"

  return (
    <AppShell>
      <PageBody page="/dashboard">
        <PageHeader page="/dashboard" title={asTyped(welcomeHeading)} />
        <>
          {notices.length > 0 ? (
            <SectionCard
              title="Notifications"
              corner={<CardCornerLink href="/communications?filter=received">See all</CardCornerLink>}
            >
              <RecordList
                page="/dashboard"
                empty={emptyList("notifications")}
                columns={[
                  { id: "client", label: "Client", part: "name" },
                  { id: "what", label: "What", part: "fact" },
                  { id: "when", label: "When", part: "fact" },
                ]}
                items={notices.map((notice) => ({
                  key: notice.id,
                  href: notice.href,
                  cells: { client: notice.clientName, what: notice.words, when: notice.sentIn },
                }))}
              />
            </SectionCard>
          ) : null}
          <SectionCard title="Today's appointments">
            <p className="text-sm text-muted-foreground">
              {formatCalendarPeriodLabel("day", todayDateString())}
            </p>
            <RecordList
              page="/dashboard"
              empty={emptyList("appointments scheduled today", { yet: false })}
              columns={[
                { id: "client", label: "Client", part: "name" },
                { id: "time", label: "Time", part: "fact" },
                { id: "location", label: "Location", part: "fact" },
                { id: "psq", label: "PSQ", part: "second-status" },
              ]}
              items={todaysAppointments.map((appt) => ({
                key: appt.appointmentId,
                href: `/appointments/${appt.appointmentId}`,
                cells: {
                  time: formatTime(appt.appointmentTime),
                  client: clientNameOnScreen({
                    firstName: appt.clientFirstName,
                    preferredName: appt.clientPreferredName,
                    lastName: appt.clientLastName,
                  }),
                  location:
                    appt.mode === "online"
                      ? "Online"
                      : resolveAppointmentLocationText(
                          appt.location,
                          appt.practiceLocationNickname,
                          appt.practiceAddress,
                          appt.practiceName,
                        ),
                  psq: psqListStatus(
                    appt.preSessionBatterySentAt,
                    appt.psqBatteryStatus,
                  ),
                },
              }))}
            />
          </SectionCard>

          <SectionCards sideBySide>
            <SectionCard title="Outstanding reports">
              {outstandingReportsCount === 0 ? (
                <EmptyLine>{emptyList("outstanding reports", { yet: false })}</EmptyLine>
              ) : (
                <Link
                  href="/funding/approvals"
                  className="text-sm text-primary hover:underline"
                >
                  {outstandingReportsCount} outstanding{" "}
                  {outstandingReportsCount === 1 ? "report" : "reports"} →
                </Link>
              )}
            </SectionCard>

            <SectionCard title="Session notes">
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
            </SectionCard>

            <SectionCard title="Clients without an appointment">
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
            </SectionCard>
          </SectionCards>
        </>
      </PageBody>
    </AppShell>
  )
}
