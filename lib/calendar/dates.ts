import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns"

import { todayDateString } from "@/lib/appointments/format"
import { formatDateWithWeekday, formatMonth, formatRange } from "@/lib/dates/format"
import { plainDateOf } from "@/lib/dates/practice-time"
import { panelHref } from "@/lib/navigation/panel-url"

export type CalendarView = "day" | "week" | "month"

export function parseCalendarView(value: string | undefined): CalendarView {
  if (value === "day" || value === "month") {
    return value
  }
  return "week"
}

export function parseAnchorDate(value: string | undefined): string {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value
  }
  return todayDateString()
}

export function parseDateString(dateStr: string): Date {
  return parseISO(`${dateStr}T12:00:00`)
}

export function getCalendarLoadRange(
  view: CalendarView,
  anchorDate: string
): { start: string; end: string } {
  const anchor = parseDateString(anchorDate)

  if (view === "day") {
    return { start: anchorDate, end: anchorDate }
  }

  if (view === "week") {
    const start = startOfWeek(anchor, { weekStartsOn: 1 })
    const end = endOfWeek(anchor, { weekStartsOn: 1 })
    return {
      start: plainDateOf(start),
      end: plainDateOf(end),
    }
  }

  const monthStart = startOfMonth(anchor)
  const rangeStart = startOfMonth(addMonths(monthStart, -1))
  const rangeEnd = endOfMonth(addMonths(monthStart, 1))
  return {
    start: plainDateOf(rangeStart),
    end: plainDateOf(rangeEnd),
  }
}

export function shiftAnchorDate(
  anchorDate: string,
  view: CalendarView,
  direction: -1 | 1
): string {
  const anchor = parseDateString(anchorDate)

  if (view === "day") {
    return plainDateOf(addDays(anchor, direction))
  }

  if (view === "week") {
    return plainDateOf(addWeeks(anchor, direction))
  }

  return plainDateOf(addMonths(anchor, direction))
}

export function getWeekDays(anchorDate: string): string[] {
  const anchor = parseDateString(anchorDate)
  const start = startOfWeek(anchor, { weekStartsOn: 1 })
  const end = endOfWeek(anchor, { weekStartsOn: 1 })
  return eachDayOfInterval({ start, end }).map((day) =>
    plainDateOf(day)
  )
}

export type MonthGridDay = {
  date: string
  inMonth: boolean
}

/** The weeks that hold a month, Mon to Sun. `sixWeeks` fills with next month's days so every month has six. */
export function getMonthGridDays(anchorDate: string, options: { sixWeeks?: boolean } = {}): MonthGridDay[] {
  const anchor = parseDateString(anchorDate)
  const monthStart = startOfMonth(anchor)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const monthEnd = endOfMonth(anchor)
  const gridEnd = options.sixWeeks ? addDays(gridStart, 6 * 7 - 1) : endOfWeek(monthEnd, { weekStartsOn: 1 })

  return eachDayOfInterval({ start: gridStart, end: gridEnd }).map((day) => ({
    date: plainDateOf(day),
    inMonth: day >= monthStart && day <= monthEnd,
  }))
}

export function formatCalendarPeriodLabel(
  view: CalendarView,
  anchorDate: string
): string {
  if (view === "day") return formatDateWithWeekday(anchorDate)

  if (view === "week") {
    const anchor = parseDateString(anchorDate)
    return formatRange(
      plainDateOf(startOfWeek(anchor, { weekStartsOn: 1 })),
      plainDateOf(endOfWeek(anchor, { weekStartsOn: 1 }))
    )
  }

  return formatMonth(anchorDate)
}

export function buildCalendarUrl(
  view: CalendarView,
  date: string,
  defaultView: CalendarView = "week",
  clientId?: string
): string {
  const params = new URLSearchParams()
  if (view !== defaultView) {
    params.set("view", view)
  }
  params.set("date", date)
  if (clientId) params.set("clientId", clientId)
  const qs = params.toString()
  return `/calendar${qs ? `?${qs}` : ""}`
}

export function newAppointmentUrl(
  date: string,
  time?: string,
  clientId?: string,
  calendar?: { view?: CalendarView; date?: string }
): string {
  const params = new URLSearchParams()
  const view = calendar?.view
  const calendarDate = calendar?.date ?? date
  if (view && view !== "week") {
    params.set("view", view)
  }
  params.set("date", calendarDate)
  if (clientId) params.set("clientId", clientId)
  return panelHref("/calendar", "new-appointment", {
    current: params,
    start: { date, time, client_id: clientId },
  })
}
