import { addDays, format } from "date-fns"
import { fromZonedTime, toZonedTime } from "date-fns-tz"

/**
 * Single source of truth for "what timezone is this practice in."
 *
 * Hardcoded for now — this is a single-practice deployment. If this
 * ever becomes multi-practice / multi-timezone, this is the one place
 * to change: swap the constant for an async lookup of the practice's
 * configured timezone (e.g. a field on practitionerProfiles).
 *
 * One thing to know before making that change: the cron sweep in
 * lib/appointments/run-automations.ts currently computes "today" ONCE per
 * run, globally, and compares every practice's appointments against it.
 * A per-practice timezone would need that sweep to compute "today" per
 * practice inside the loop instead — a change to the query shape, not
 * just this constant.
 */
export const PRACTICE_TIMEZONE = "Australia/Sydney"

/** @deprecated use PRACTICE_TIMEZONE — kept as an alias so existing imports don't break */
export const SYDNEY_TIMEZONE = PRACTICE_TIMEZONE

/** Today's date, in the practice's local timezone, as "yyyy-MM-dd". */
export function todayDateString(): string {
  return format(toZonedTime(new Date(), PRACTICE_TIMEZONE), "yyyy-MM-dd")
}

/** This year, in the practice's local timezone. */
export function currentPracticeYear(): number {
  return Number(todayDateString().slice(0, 4))
}

/** Today + N days, in the practice's local timezone, as "yyyy-MM-dd". */
export function sydneyDatePlusDays(days: number): string {
  const practiceNow = toZonedTime(new Date(), PRACTICE_TIMEZONE)
  return format(addDays(practiceNow, days), "yyyy-MM-dd")
}

/**
 * Converts a local practice-timezone date+time into a UTC Date instant.
 * Use when you have a wall-clock date/time (e.g. an appointment's date
 * and time fields) and need an actual timestamp for comparison/storage.
 */
export function practiceLocalToUtc(localDateTime: Date): Date {
  return fromZonedTime(localDateTime, PRACTICE_TIMEZONE)
}

/**
 * Computes the actual end-time instant of an appointment, as a UTC Date.
 * Combines the appointment's local wall-clock date + time with its
 * duration, in the practice's timezone.
 */
export function appointmentEndTimeUtc(
  appointmentDate: string,
  appointmentTime: string,
  durationMinutes: number
): Date {
  const [hours, minutes] = appointmentTime.split(":").map(Number)
  const [year, month, day] = appointmentDate.split("-").map(Number)
  const localStart = new Date(year, month - 1, day, hours, minutes, 0, 0)
  const localEnd = new Date(localStart.getTime() + durationMinutes * 60_000)
  return practiceLocalToUtc(localEnd)
}

/**
 * Safely formats a stored date value for a `<input type="date">` field.
 * Plain "yyyy-MM-dd" values pass through unchanged. Values with a time
 * component are converted through the practice's local timezone (not
 * UTC) so the calendar date shown always matches what a person in the
 * practice's timezone would call "that day."
 */
export function formatDateForInput(value: string | null): string {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const raw = value.includes("T") ? value : `${value}T00:00:00`
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ""
  return format(toZonedTime(date, PRACTICE_TIMEZONE), "yyyy-MM-dd")
}

/** Today's date in the practice's local timezone, for defaulting a date input. */
export function todayDateInput(): string {
  return todayDateString()
}

export type DateInput = string | Date | null | undefined
export type DayParts = { year: number; month: number; day: number }
export type DateReading = DayParts & { clock: { hour: number; minute: number } | null }

function isRealDay(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
}

const practiceParts = new Intl.DateTimeFormat("en-AU", {
  timeZone: PRACTICE_TIMEZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
})

function readInstant(date: Date): DateReading | null {
  if (Number.isNaN(date.getTime())) return null
  const parts = practiceParts.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value)
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    clock: { hour: get("hour") % 24, minute: get("minute") },
  }
}

const PLAIN_DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const WITH_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i

function zoneSuffix(zone: string | undefined): string {
  if (!zone || zone.toUpperCase() === "Z") return "Z"
  const digits = zone.slice(1).replace(":", "")
  return `${zone[0]}${digits.slice(0, 2)}:${digits.slice(2, 4) || "00"}`
}

/**
 * Which day (and time) a value is in the practice's zone. A plain date
 * (`2027-02-15`) is a calendar day and never moves. A `Date`, ISO text with a
 * time, or Postgres text (`2026-12-27 21:00:00+00`) is an instant; text with a
 * time and no offset is read as UTC. Empty or unreadable gives null.
 */
export function readDateValue(value: DateInput): DateReading | null {
  if (value == null) return null
  if (value instanceof Date) return readInstant(value)
  const text = value.trim()
  if (!text) return null
  const plain = PLAIN_DAY.exec(text)
  if (plain) {
    const [year, month, day] = [Number(plain[1]), Number(plain[2]), Number(plain[3])]
    return isRealDay(year, month, day) ? { year, month, day, clock: null } : null
  }
  const timed = WITH_TIME.exec(text)
  if (!timed) return null
  const [year, month, day, hour, minute] = [1, 2, 3, 4, 5].map((index) => Number(timed[index]))
  if (!isRealDay(year, month, day) || hour > 23 || minute > 59) return null
  const seconds = timed[6] ?? "00"
  const fraction = timed[7] ? `.${timed[7].slice(0, 3).padEnd(3, "0")}` : ""
  return readInstant(
    new Date(`${timed[1]}-${timed[2]}-${timed[3]}T${timed[4]}:${timed[5]}:${seconds}${fraction}${zoneSuffix(timed[8])}`)
  )
}

function dayString(parts: DayParts): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`
}

/** The day a value falls on in the practice's zone, as `yyyy-MM-dd`, or "". A plain date is itself. */
export function practiceDayOf(value: DateInput): string {
  const parts = readDateValue(value)
  return parts ? dayString(parts) : ""
}

/** A plain date plus N days (negative for before), as `yyyy-MM-dd`, or "". The same in every zone. */
export function addDaysToDate(date: string, days: number): string {
  const parts = readDateValue(date)
  if (!parts || parts.clock) return ""
  const moved = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return dayString({ year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() })
}

/**
 * A plain date plus N months, as `yyyy-MM-dd`, or "". A day past the end of the
 * new month rolls on (31 Jan + 1 month is 3 Mar, or 2 Mar in a leap year), as it always has.
 */
export function addMonthsToDate(date: string, months: number): string {
  const parts = readDateValue(date)
  if (!parts || parts.clock) return ""
  const moved = new Date(Date.UTC(parts.year, parts.month - 1 + months, parts.day))
  return dayString({ year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() })
}

/**
 * The calendar day of a `Date` made by date-fns sums on a plain date (those
 * work in the zone the code runs in, so the day is read in that zone).
 */
export function plainDateOf(localDate: Date): string {
  return format(localDate, "yyyy-MM-dd")
}
