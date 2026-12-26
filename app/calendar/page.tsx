import Link from "next/link"
import { Suspense } from "react"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { CalendarControls } from "@/components/calendar/calendar-controls"
import { CalendarMonthView } from "@/components/calendar/calendar-month-view"
import { CalendarTimedGrid } from "@/components/calendar/calendar-timed-grid"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getMemberships } from "@/lib/actions/practitioner-practice"
import { loadAppointmentsForPractitionerInRange } from "@/lib/appointments/load"
import { requirePractitionerContext } from "@/lib/auth"
import {
  getCalendarLoadRange,
  getWeekDays,
  parseAnchorDate,
  parseCalendarView,
} from "@/lib/calendar/dates"
import { newAppointmentPanelHref } from "@/lib/appointments/panel-url"
import { formatTimeForInput } from "@/lib/dates/time"

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string
    date?: string
    clientId?: string
  }>
}) {
  const { view: viewParam, date: dateParam, clientId } = await searchParams
  const calendarParams = new URLSearchParams()
  if (viewParam) calendarParams.set("view", viewParam)
  if (dateParam) calendarParams.set("date", dateParam)
  if (clientId) calendarParams.set("clientId", clientId)
  const context = await requirePractitionerContext()
  const view = parseCalendarView(viewParam)
  const anchorDate = parseAnchorDate(dateParam)
  const { start, end } = getCalendarLoadRange(view, anchorDate)

  const [appointments, profile, memberships] = await Promise.all([
    loadAppointmentsForPractitionerInRange(
      context.practiceId,
      context.practitionerProfileId,
      start,
      end,
    ),
    getPractitionerProfile(),
    getMemberships(context.practitionerProfileId),
  ])

  const calendarSettings = {
    startTime:
      formatTimeForInput(profile?.calendarStartTime ?? "07:00:00") ||
      "07:00:00",
    endTime:
      formatTimeForInput(profile?.calendarEndTime ?? "20:00:00") || "20:00:00",
    intervalMinutes: profile?.calendarIntervalMinutes ?? 30,
  }

  const availabilityBlocks = memberships.flatMap((membership) =>
    membership.availabilityBlocks.map((block) => ({
      dayOfWeek: block.dayOfWeek,
      startTime: String(block.startTime),
      endTime: String(block.endTime),
      mode: block.mode,
    })),
  )

  const timedDays =
    view === "day"
      ? [anchorDate]
      : view === "week"
        ? getWeekDays(anchorDate)
        : []

  return (
    <AppShell>
      <PageBody page="/calendar">
        <PageHeader
          page="/calendar"
          title="Calendar"
          action={
            <Button asChild>
              <Link
                href={newAppointmentPanelHref("/calendar", calendarParams, {
                  date: anchorDate,
                  clientId,
                })}
              >
                New appointment
              </Link>
            </Button>
          }
        />

        <div className="mb-4 sm:mb-6">
          <CalendarControls
            view={view}
            anchorDate={anchorDate}
            clientId={clientId}
          />
        </div>

        {view === "month" ? (
          <CalendarMonthView
            anchorDate={anchorDate}
            appointments={appointments}
            clientId={clientId}
          />
        ) : (
          <CalendarTimedGrid
            days={timedDays}
            appointments={appointments}
            calendarSettings={calendarSettings}
            availabilityBlocks={availabilityBlocks}
            clientId={clientId}
            calendarView={view}
            calendarDate={anchorDate}
          />
        )}
        <Suspense fallback={null}>
          <AppointmentPanelHost practiceId={context.practiceId} />
        </Suspense>
      </PageBody>
    </AppShell>
  )
}
