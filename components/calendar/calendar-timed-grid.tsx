import { Link } from "@/components/shared/page-link"

import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import {
  buildCalendarUrl,
  newAppointmentUrl,
  type CalendarView,
} from "@/lib/calendar/dates"
import { panelHref } from "@/lib/navigation/panel-url"
import {
  isSlotAvailable,
  type AvailabilityBlock,
} from "@/lib/calendar/availability"
import {
  CALENDAR_BLOCK_GAP_PX,
  layoutCalendarGrid,
  type CalendarOverlap,
  type PlacedAppointment,
} from "@/lib/calendar/layout"
import { formatAppointmentClientName } from "@/lib/calendar/time-slots"
import type { CalendarAppointment } from "@/lib/appointments/load"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { todayDateString } from "@/lib/appointments/format"
import {
  formatDateTimeWithWeekday, formatDateWithWeekday,
  formatDayOfMonth,
  formatTime,
  formatWeekday,
} from "@/lib/dates/format"
import { cn } from "@/lib/utils"

const MOBILE_INTERVAL_MINUTES = 60

type CalendarSettings = {
  startTime: string
  endTime: string
  intervalMinutes: number
}

function calendarSearchParams(
  view: CalendarView,
  date: string,
  clientId?: string
): URLSearchParams {
  const params = new URLSearchParams()
  if (view !== "week") params.set("view", view)
  params.set("date", date)
  if (clientId) params.set("clientId", clientId)
  return params
}

type MoreAtThisTime = { count: number; dayHref: string; label: string }

function AppointmentBlock({
  appointment,
  heightPx,
  detailed,
  more,
  calendarView,
  calendarDate,
  clientId,
}: {
  appointment: CalendarAppointment
  heightPx: number
  detailed: boolean
  /** Phone week: the whole block opens that day in Day view and shows "+N". */
  more: MoreAtThisTime | null
  calendarView: CalendarView
  calendarDate: string
  clientId?: string
}) {
  const href = panelHref("/calendar", "appointment", {
    id: appointment.appointmentId,
    current: calendarSearchParams(calendarView, calendarDate, clientId),
  })
  const showExtraDetail = detailed && heightPx >= 72 && !more
  const isCancelled = appointment.status === "cancelled"

  if (!showExtraDetail) {
    return (
      <Link
        href={more ? more.dayHref : href}
        aria-label={more?.label}
        data-calendar-appointment={appointment.appointmentId}
        data-calendar-more={more?.count}
        className={cn(
          "flex h-full min-h-0 flex-col justify-center truncate rounded-md border px-1 text-[10px] font-medium leading-tight sm:px-2 sm:text-xs",
          isCancelled
            ? "border-muted-foreground/20 bg-muted/40 text-muted-foreground hover:bg-muted/50"
            : "border-primary/20 bg-primary/10 text-primary hover:bg-primary/15"
        )}
      >
        {more ? (
          <span className="flex min-w-0 items-center gap-0.5">
            <span className={cn("min-w-0 truncate", isCancelled && "line-through")}>
              {formatAppointmentClientName(appointment)}
            </span>
            <span className="shrink-0">+{more.count}</span>
          </span>
        ) : (
          <span className={cn(isCancelled && "line-through")}>
            {formatAppointmentClientName(appointment)}
          </span>
        )}
      </Link>
    )
  }

  const locationText =
    appointment.mode === "online"
      ? "Online"
      : resolveAppointmentLocationText(
          appointment.location,
          appointment.practiceLocationNickname,
          appointment.practiceAddress,
          appointment.practiceName
        )

  return (
    <Link
      href={href}
      data-calendar-appointment={appointment.appointmentId}
      className={cn(
        "flex h-full min-h-0 flex-col justify-center gap-1 truncate rounded-md border px-2 py-1.5 text-xs font-medium leading-tight",
        isCancelled
          ? "border-muted-foreground/20 bg-muted/40 text-muted-foreground hover:bg-muted/50"
          : "border-primary/20 bg-primary/10 text-primary hover:bg-primary/15"
      )}
    >
      <span className={cn("truncate", isCancelled && "line-through")}>
        {formatAppointmentClientName(appointment)}
      </span>
      <span
        className={cn(
          "truncate text-[11px] font-normal",
          isCancelled ? "text-muted-foreground" : "text-primary/80"
        )}
      >
        {locationText}
      </span>
      {isCancelled ? (
        <span className="text-[11px] font-normal text-muted-foreground">
          Cancelled
        </span>
      ) : (
        <PsqStatusBadge
          sentAt={appointment.preSessionBatterySentAt}
          psqBatteryStatus={appointment.psqBatteryStatus}
        />
      )}
    </Link>
  )
}

function PlacedBlock({
  block,
  day,
  detailed,
  calendarView,
  calendarDate,
  clientId,
}: {
  block: PlacedAppointment
  day: string
  detailed: boolean
  calendarView: CalendarView
  calendarDate: string
  clientId?: string
}) {
  const count = block.hidden.length
  const more =
    count > 0
      ? {
          count,
          dayHref: buildCalendarUrl("day", day, "week", clientId),
          label: `${formatAppointmentClientName(block.appointment)} and ${count} more at this time. Open ${formatDateWithWeekday(day)}`,
        }
      : null
  return (
    <div
      data-calendar-block
      className="absolute z-10 rounded-md bg-background"
      style={{
        top: block.topPx,
        height: block.heightPx,
        left: `calc(${block.left * 100}% + ${CALENDAR_BLOCK_GAP_PX}px)`,
        width: `calc(${block.width * 100}% - ${CALENDAR_BLOCK_GAP_PX * 2}px)`,
      }}
    >
      <AppointmentBlock
        appointment={block.appointment}
        heightPx={block.heightPx}
        detailed={detailed}
        more={more}
        calendarView={calendarView}
        calendarDate={calendarDate}
        clientId={clientId}
      />
    </div>
  )
}

function TimedGridTable({
  days,
  appointments,
  calendarSettings,
  rowMinutes,
  overlap,
  availabilityBlocks,
  clientId,
  calendarView,
  calendarDate,
}: {
  days: string[]
  appointments: CalendarAppointment[]
  calendarSettings: CalendarSettings
  rowMinutes: number
  overlap: CalendarOverlap
  availabilityBlocks: AvailabilityBlock[]
  clientId?: string
  calendarView: CalendarView
  calendarDate: string
}) {
  const today = todayDateString()
  const isDayView = days.length === 1
  const layout = layoutCalendarGrid({
    days,
    appointments,
    startTime: calendarSettings.startTime,
    endTime: calendarSettings.endTime,
    rowMinutes,
    overlap,
  })

  return (
    <div className="rounded-lg border bg-background">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-12 border-b bg-muted/40 px-1 py-2 text-left text-[10px] font-medium text-muted-foreground sm:w-20 sm:px-2 sm:text-xs" />
            {days.map((day) => {
              const isToday = day === today

              return (
                <th
                  key={day}
                  className="border-b border-l bg-muted/40 px-1 py-2 text-center text-xs font-medium text-muted-foreground sm:px-2"
                >
                  <div className="flex flex-col items-center gap-0.5">
                    <span
                      className={cn(
                        "uppercase",
                        isDayView ? "text-sm sm:text-base" : "text-[10px] sm:text-xs"
                      )}
                    >
                      {isDayView ? formatWeekday(day, "long") : formatWeekday(day, "letter")}
                    </span>
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full text-sm font-medium sm:size-7",
                        isToday && "bg-primary text-primary-foreground"
                      )}
                    >
                      {formatDayOfMonth(day)}
                    </span>
                  </div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="w-12 bg-muted/20 p-0 align-top sm:w-20">
              {layout.rows.map((row) => (
                <div
                  key={row.time}
                  className="border-b px-1 py-1 text-[10px] text-muted-foreground sm:px-2 sm:text-xs"
                  style={{ height: row.heightPx }}
                >
                  {formatTime(row.time)}
                </div>
              ))}
            </td>
            {layout.days.map(({ date: day, placed }) => (
              <td key={day} className="border-l p-0 align-top">
                <div className="relative" style={{ height: layout.heightPx }}>
                  {layout.rows.map((row) => {
                    const available = isSlotAvailable(day, row.time, availabilityBlocks)
                    return (
                      <Link
                        key={row.time}
                        href={newAppointmentUrl(day, row.time, clientId, {
                          view: calendarView,
                          date: calendarDate,
                        })}
                        className={cn(
                          "block truncate border-b",
                          available
                            ? "hover:bg-muted/50"
                            : "bg-muted/30 hover:bg-muted/40"
                        )}
                        style={{ height: row.heightPx }}
                        aria-label={`Add appointment, ${formatDateTimeWithWeekday(day, row.time)}`}
                      />
                    )
                  })}
                  {placed.map((block) => (
                    <PlacedBlock
                      key={block.appointment.appointmentId}
                      block={block}
                      day={day}
                      detailed={isDayView}
                      calendarView={calendarView}
                      calendarDate={calendarDate}
                      clientId={clientId}
                    />
                  ))}
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function CalendarTimedGrid({
  days,
  appointments,
  calendarSettings,
  availabilityBlocks,
  clientId,
  calendarView,
  calendarDate,
}: {
  days: string[]
  appointments: CalendarAppointment[]
  calendarSettings: CalendarSettings
  availabilityBlocks: AvailabilityBlock[]
  clientId?: string
  calendarView: CalendarView
  calendarDate: string
}) {
  const isDayView = days.length === 1

  return (
    <>
      <div className="block md:hidden" data-calendar-layout="phone">
        <TimedGridTable
          days={days}
          appointments={appointments}
          calendarSettings={calendarSettings}
          rowMinutes={MOBILE_INTERVAL_MINUTES}
          overlap={isDayView ? "side-by-side" : "one-with-count"}
          availabilityBlocks={availabilityBlocks}
          clientId={clientId}
          calendarView={calendarView}
          calendarDate={calendarDate}
        />
      </div>
      <div className="hidden md:block" data-calendar-layout="computer">
        <TimedGridTable
          days={days}
          appointments={appointments}
          calendarSettings={calendarSettings}
          rowMinutes={calendarSettings.intervalMinutes}
          overlap="side-by-side"
          availabilityBlocks={availabilityBlocks}
          clientId={clientId}
          calendarView={calendarView}
          calendarDate={calendarDate}
        />
      </div>
    </>
  )
}
