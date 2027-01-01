import { Link } from "@/components/shared/page-link"

import { buildCalendarUrl, getMonthGridDays } from "@/lib/calendar/dates"
import {
  formatAppointmentClientName,
  groupAppointmentsByDate,
} from "@/lib/calendar/time-slots"
import type { CalendarAppointment } from "@/lib/appointments/load"
import { todayDateString } from "@/lib/appointments/format"
import { formatDayOfMonth, WEEKDAY_LABELS, WEEKDAY_LETTERS } from "@/lib/dates/format"
import { cn } from "@/lib/utils"

const MOBILE_VISIBLE_APPOINTMENTS = 2
const DESKTOP_VISIBLE_APPOINTMENTS = 4
const MIN_ROW_HEIGHT_REM = 3.5

/** Pixel heights of a day cell's parts, from the classes below: padding, day number, one name, the gap, "+N more". */
const PHONE_CELL = { frame: 8 + 24 + 4, item: 17, gap: 2, more: 15 }
const WIDE_CELL = { frame: 16 + 28 + 4, item: 18, gap: 2, more: 16 }

/** A week row is tall enough for its busiest day's names and its "+N more" on a phone and a computer, so nothing is cut off unseen. */
function weekRowRem(counts: number[], visible: number, cell: typeof PHONE_CELL): number {
  const busiest = Math.max(0, ...counts)
  if (busiest === 0) return MIN_ROW_HEIGHT_REM
  const shown = Math.min(busiest, visible)
  const px =
    cell.frame + shown * cell.item + (shown - 1) * cell.gap + (busiest > visible ? cell.gap + cell.more : 0) + 2
  return Math.max(MIN_ROW_HEIGHT_REM, px / 16)
}

export function CalendarMonthView({
  anchorDate,
  appointments,
  clientId,
}: {
  anchorDate: string
  appointments: CalendarAppointment[]
  clientId?: string
}) {
  const gridDays = getMonthGridDays(anchorDate)
  const appointmentsByDate = groupAppointmentsByDate(appointments)
  const today = todayDateString()
  const weekRowCount = gridDays.length / 7
  const weekCounts = Array.from({ length: weekRowCount }, (_, week) =>
    gridDays.slice(week * 7, week * 7 + 7).map(({ date }) => appointmentsByDate.get(date)?.length ?? 0)
  )
  const rowRems = weekCounts.map((counts) =>
    Math.max(
      weekRowRem(counts, MOBILE_VISIBLE_APPOINTMENTS, PHONE_CELL),
      weekRowRem(counts, DESKTOP_VISIBLE_APPOINTMENTS, WIDE_CELL)
    )
  )

  return (
    <div className="flex h-[calc(100dvh-200px)] flex-col overflow-hidden rounded-lg border bg-background sm:h-[calc(100dvh-280px)]">
      <div className="grid shrink-0 grid-cols-7 border-b bg-muted/40 text-xs font-medium text-muted-foreground">
        {WEEKDAY_LABELS.map((label, index) => (
          <div
            key={label}
            className={cn(
              "border-l px-1 py-2 text-center sm:px-2",
              index === 0 && "border-l-0"
            )}
          >
            <span className="sm:hidden">{WEEKDAY_LETTERS[index]}</span>
            <span className="hidden sm:inline">{label}</span>
          </div>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className="grid h-full min-h-0 grid-cols-7"
          style={{
            gridTemplateRows: rowRems.map((rem) => `minmax(${rem}rem, 1fr)`).join(" "),
            minHeight: `${rowRems.reduce((total, rem) => total + rem, 0)}rem`,
          }}
        >
          {gridDays.map(({ date, inMonth }, index) => {
            const dayAppointments = appointmentsByDate.get(date) ?? []
            const isToday = date === today
            const dayNumber = formatDayOfMonth(date)
            const mobileVisible = dayAppointments.slice(
              0,
              MOBILE_VISIBLE_APPOINTMENTS
            )
            const desktopVisible = dayAppointments.slice(
              0,
              DESKTOP_VISIBLE_APPOINTMENTS
            )
            const hiddenMobileCount =
              dayAppointments.length - MOBILE_VISIBLE_APPOINTMENTS
            const hiddenDesktopCount =
              dayAppointments.length - DESKTOP_VISIBLE_APPOINTMENTS
            const isFirstColumn = index % 7 === 0

            return (
              <Link
                key={date}
                href={buildCalendarUrl("day", date, "week", clientId)}
                className={cn(
                  "flex min-h-0 flex-col overflow-hidden border-b border-l p-1 hover:bg-muted/30 sm:p-2",
                  isFirstColumn && "border-l-0",
                  !inMonth && "bg-muted/20 text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium sm:size-7 sm:text-sm",
                    isToday && "bg-primary text-primary-foreground",
                    dayAppointments.length > 0 && "mb-1"
                  )}
                >
                  {dayNumber}
                </span>
                {dayAppointments.length > 0 ? (
                  <>
                    <div className="min-h-0 flex-1 space-y-0.5 overflow-hidden sm:hidden">
                      {mobileVisible.map((appointment) => (
                        <span
                          key={appointment.appointmentId}
                          className={cn(
                            "block truncate rounded border px-1 text-[10px] font-medium",
                            appointment.status === "cancelled"
                              ? "border-muted-foreground/20 bg-muted/40 text-muted-foreground line-through"
                              : "border-primary/20 bg-primary/10 text-primary"
                          )}
                        >
                          {formatAppointmentClientName(appointment)}
                        </span>
                      ))}
                      {hiddenMobileCount > 0 ? (
                        <span className="block truncate text-[10px] text-muted-foreground">
                          +{hiddenMobileCount} more
                        </span>
                      ) : null}
                    </div>
                    <div className="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-hidden sm:flex">
                      {desktopVisible.map((appointment) => (
                        <span
                          key={appointment.appointmentId}
                          className={cn(
                            "block truncate rounded border px-2 text-xs font-medium",
                            appointment.status === "cancelled"
                              ? "border-muted-foreground/20 bg-muted/40 text-muted-foreground line-through"
                              : "border-primary/20 bg-primary/10 text-primary"
                          )}
                        >
                          {formatAppointmentClientName(appointment)}
                        </span>
                      ))}
                      {hiddenDesktopCount > 0 ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          +{hiddenDesktopCount} more
                        </span>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
