import { daysInMonth } from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"

export const DATE_OF_BIRTH_MISSING = "Enter the year, month and day."
export const DATE_OF_BIRTH_INVALID = "That date doesn't exist. Check the day and month."
export const DATE_OF_BIRTH_FUTURE = "Date of birth can't be in the future."

export type DateOfBirthParts = {
  day: string
  month: string
  year: string
}

export type DateOfBirthParse =
  | { status: "empty" }
  | { status: "partial" }
  | { status: "invalid" }
  | { status: "future"; value: string }
  | { status: "ok"; value: string }

export function partsFromIso(value: string): DateOfBirthParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return { day: "", month: "", year: "" }
  return { day: String(Number(match[3])), month: String(Number(match[2])), year: match[1] }
}

export function parseDateOfBirthParts(
  parts: DateOfBirthParts,
  today = todayDateString()
): DateOfBirthParse {
  const day = parts.day.trim()
  const month = parts.month.trim()
  const year = parts.year.trim()
  if (!day && !month && !year) return { status: "empty" }
  if (!day || !month || !year) return { status: "partial" }
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) {
    return { status: "invalid" }
  }
  const dayNum = Number(day)
  const monthNum = Number(month)
  const yearNum = Number(year)
  if (monthNum < 1 || monthNum > 12) return { status: "invalid" }
  if (dayNum < 1 || dayNum > daysInMonth(yearNum, monthNum)) return { status: "invalid" }
  const value = `${year.padStart(4, "0")}-${String(monthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`
  if (value > today) return { status: "future", value }
  return { status: "ok", value }
}

export function dateOfBirthError(parsed: DateOfBirthParse): string | null {
  if (parsed.status === "partial") return DATE_OF_BIRTH_MISSING
  if (parsed.status === "invalid") return DATE_OF_BIRTH_INVALID
  if (parsed.status === "future") return DATE_OF_BIRTH_FUTURE
  return null
}

/**
 * A part-picked date always needs the rest, required or not.
 * A completely empty date needs a message only when the field is required.
 * Both wait until the field has been left or the form is saved.
 */
export function dateOfBirthErrorToShow(
  parsed: DateOfBirthParse,
  touched: boolean,
  required: boolean
): string | null {
  if (!touched || parsed.status === "ok") return null
  if (parsed.status === "empty") return required ? DATE_OF_BIRTH_MISSING : null
  return DATE_OF_BIRTH_MISSING
}

/** True when some, but not all, of year, month and day are picked. */
export function dateOfBirthIsPartial(parsed: DateOfBirthParse): boolean {
  return parsed.status === "partial" || parsed.status === "invalid" || parsed.status === "future"
}

function todayParts(today: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today)
  if (!match) return { year: 0, month: 0, day: 0 }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

/** This year first, then back 120 years. A saved year outside that range is kept. */
export function dateOfBirthYears(selected: number | null, today = todayDateString()): number[] {
  const through = todayParts(today).year
  const years: number[] = []
  for (let year = through; year >= through - 120; year -= 1) years.push(year)
  if (selected != null && !years.includes(selected)) years.push(selected)
  return years.sort((a, b) => b - a)
}

/** Months that are not after today, when the year is the current year. */
export function dateOfBirthMonths(year: number | null, today = todayDateString()): number[] {
  if (year == null) return []
  const now = todayParts(today)
  const last = year === now.year ? now.month : 12
  return Array.from({ length: last }, (_, index) => index + 1)
}

/** Days in the month, and not after today when the month is the current month. */
export function dateOfBirthDays(
  year: number | null,
  month: number | null,
  today = todayDateString()
): number[] {
  if (year == null || month == null) return []
  const now = todayParts(today)
  let last = daysInMonth(year, month)
  if (year === now.year && month === now.month) last = Math.min(last, now.day)
  return Array.from({ length: last }, (_, index) => index + 1)
}

/** If the day is no longer in the list, clear it so it has to be picked again. */
export function clearImpossibleDay(
  year: number | null,
  month: number | null,
  day: number | null,
  today = todayDateString()
): number | null {
  if (day == null) return null
  return dateOfBirthDays(year, month, today).includes(day) ? day : null
}

/** YYYY-MM-DD only when year, month and day are all picked. */
export function storedDateOfBirth(year: number | null, month: number | null, day: number | null): string {
  if (year == null || month == null || day == null) return ""
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}
