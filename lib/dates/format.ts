/**
 * DT-1: the one place that turns a date or a time into words.
 *
 * A plain date (`2027-02-15`) is a calendar day and never moves. Anything with
 * a time (a `Date`, ISO text with a time, or Postgres text such as
 * `2026-12-27 21:00:00+00`) shows the day and time in the practice's time
 * zone. The answer is the same on the server, in Sydney and in a browser set
 * to any other zone. Empty and unreadable values both give "".
 */

import { displayedAge, type AgeReading } from "@/lib/dates/age"
import {
  formatPartialDate,
  MONTH_LABELS,
  parsePartialDate,
  precisionForPartialDate,
} from "@/lib/dates/partial-date"
import {
  PRACTICE_TIMEZONE,
  practiceDayOf,
  readDateValue as read,
  type DateInput,
  type DayParts,
} from "@/lib/dates/practice-time"
import { formatTimeLabel } from "@/lib/dates/time"

export type { DateInput }

/** Mon … Sun, in the calendar's order. */
export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

const WEEKDAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const
/** M … Su, for the calendar's narrow column headings. */
export const WEEKDAY_LETTERS = ["M", "Tu", "W", "Th", "F", "Sa", "Su"] as const

function weekdayIndex(parts: DayParts): number {
  const sundayFirst = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  return sundayFirst === 0 ? 6 : sundayFirst - 1
}

function dayWords(parts: DayParts): string {
  return `${parts.day} ${MONTH_LABELS[parts.month - 1]} ${parts.year}`
}

function clockWords(clock: { hour: number; minute: number }): string {
  const suffix = clock.hour >= 12 ? "pm" : "am"
  const hour12 = clock.hour % 12 === 0 ? 12 : clock.hour % 12
  return `${hour12}:${String(clock.minute).padStart(2, "0")} ${suffix}`
}

/** 15 Feb 2027 */
export function formatDate(value: DateInput): string {
  const parts = read(value)
  return parts ? dayWords(parts) : ""
}

/** Mon, 15 Feb 2027 */
export function formatDateWithWeekday(value: DateInput): string {
  const parts = read(value)
  if (!parts) return ""
  return `${WEEKDAY_LABELS[weekdayIndex(parts)]}, ${dayWords(parts)}`
}

/** Monday · Mon · M (the calendar's narrow column heading uses "M", "Tu" …). */
export function formatWeekday(value: DateInput, width: "long" | "short" | "letter" = "short"): string {
  const parts = read(value)
  if (!parts) return ""
  const index = weekdayIndex(parts)
  if (width === "long") return WEEKDAY_LONG[index]
  if (width === "letter") return WEEKDAY_LETTERS[index]
  return WEEKDAY_LABELS[index]
}

/** 15, the day of the month a value falls on. */
export function formatDayOfMonth(value: DateInput): string {
  const parts = read(value)
  return parts ? String(parts.day) : ""
}

/** 9:00 am. A clock time (`09:00`, `09:00:00`) is shown as it is; an instant in the practice's zone. */
export function formatTime(value: DateInput): string {
  if (value == null) return ""
  if (typeof value === "string") {
    const text = value.trim()
    if (!text) return ""
    const clock = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(text)
    if (clock) {
      if (Number(clock[1]) > 23 || Number(clock[2]) > 59) return ""
      return formatTimeLabel(text)
    }
  }
  const parts = read(value)
  return parts?.clock ? clockWords(parts.clock) : ""
}

/** 15 Feb 2027, 9:00 am. A plain date with a clock time is shown as given. */
export function formatDateTime(value: DateInput, time?: string | null): string {
  if (typeof value === "string" && time) {
    const date = formatDate(value)
    if (!date) return ""
    const clock = formatTime(time)
    return clock ? `${date}, ${clock}` : date
  }
  const parts = read(value)
  if (!parts) return ""
  return parts.clock ? `${dayWords(parts)}, ${clockWords(parts.clock)}` : dayWords(parts)
}

/** Mon, 15 Feb 2027, 9:00 am */
export function formatDateTimeWithWeekday(value: DateInput, time?: string | null): string {
  const day = formatDateWithWeekday(value)
  if (!day) return ""
  const clock = time ? formatTime(time) : formatTime(value)
  return clock ? `${day}, ${clock}` : day
}

/** 18 Dec 2026, 8:21 am AEDT. The accepted time on an agreement. */
export function formatAcceptedTime(value: Date | null | undefined): string {
  if (!value || Number.isNaN(value.getTime())) return ""
  const zone =
    new Intl.DateTimeFormat("en-AU", { timeZone: PRACTICE_TIMEZONE, timeZoneName: "short" })
      .formatToParts(value)
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  const words = formatDateTime(value)
  return zone ? `${words} ${zone}` : words
}

/** Feb 2027. Takes `yyyy-MM`, a date, or an instant; a year on its own stays a year. */
export function formatMonth(value: DateInput): string {
  if (value == null) return ""
  if (typeof value === "string") {
    const text = value.trim()
    if (!text) return ""
    if (/^\d{4}(-\d{2})?$/.test(text)) {
      const parsed = parsePartialDate(text)
      if (parsed.year == null) return ""
      if (parsed.month == null) return text.length === 4 ? String(parsed.year) : ""
      return `${MONTH_LABELS[parsed.month - 1]} ${parsed.year}`
    }
  }
  const parts = read(value)
  return parts ? `${MONTH_LABELS[parts.month - 1]} ${parts.year}` : ""
}

/** 2019 · Mar 2019 · 4 Jun 2010 */
export function formatFlexibleDate(value: string | null | undefined): string {
  if (!value) return ""
  const parsed = parsePartialDate(value)
  const precision = precisionForPartialDate(parsed)
  if (!precision) return ""
  const stored = formatPartialDate(parsed)
  if (precision === "year") return stored
  if (precision === "year_month") return formatMonth(stored)
  return formatDate(stored)
}

/** 2019 · Mar 2019 · 4 Jun 2010, from a year and an optional month and day. */
export function formatFlexibleDateParts(parts: {
  year: number | null | undefined
  month?: number | null
  day?: number | null
}): string {
  if (parts.year == null) return ""
  const month = parts.month ?? null
  return formatFlexibleDate(
    formatPartialDate({ year: parts.year, month, day: month == null ? null : (parts.day ?? null) })
  )
}

/** 51, and ~52 when approximate */
export function formatAge(reading: AgeReading | number | string | null | undefined): string {
  if (reading == null || reading === "") return ""
  if (typeof reading === "number") return String(reading)
  if (typeof reading === "string") return reading
  return displayedAge(reading)
}

/** aged 51 years */
export function formatAgeInSentence(age: string | number | null | undefined): string {
  if (age == null || age === "") return ""
  const text = String(age).replace(/^~/, "")
  if (!/^\d+$/.test(text) && !/^~\d+$/.test(String(age))) {
    const raw = String(age)
    if (!raw) return ""
    return `aged ${raw} years`
  }
  const shown = typeof age === "number" ? String(age) : String(age)
  return `aged ${shown} years`
}

function formatRangeSide(value: string): string {
  return formatDate(value) || formatFlexibleDate(value) || value
}

/**
 * 15 Feb – 21 Feb 2027 · 1 Jul 2026 – ongoing · 12 Dec 2026 when start and end
 * are the same day.
 */
export function formatRange(start: DateInput, end: DateInput): string {
  const startText = start instanceof Date ? practiceDayOf(start) : (start ?? "").trim()
  const endText = end instanceof Date ? practiceDayOf(end) : (end ?? "").trim()
  if (!startText && !endText) return ""
  const startParts = read(startText)
  const endParts = read(endText)
  const sameDay = startParts && endParts && practiceDayOf(startText) === practiceDayOf(endText)
  if (sameDay || (startText && startText === endText)) return formatRangeSide(startText)
  const startLabel = startText ? formatRangeSide(startText) : ""
  if (!endText) return startLabel ? `${startLabel} – ongoing` : "ongoing"
  const endLabel = formatRangeSide(endText)
  if (!startLabel) return endLabel
  if (startParts && endParts && startParts.year === endParts.year) {
    return `${startParts.day} ${MONTH_LABELS[startParts.month - 1]} – ${endLabel}`
  }
  return `${startLabel} – ${endLabel}`
}
