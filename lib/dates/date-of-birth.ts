import { daysInMonth } from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"

export const DATE_OF_BIRTH_MISSING = "Enter the day, month and year."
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

export function parsePastedDateOfBirth(text: string): DateOfBirthParts | null {
  const trimmed = text.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed)
  if (iso) {
    return { year: iso[1], month: iso[2], day: iso[3] }
  }
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(trimmed)
  if (dmy) {
    return { day: dmy[1], month: dmy[2], year: dmy[3] }
  }
  return null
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

/** Partial dates wait until the field has been left. Invalid and future dates show straight away. */
export function dateOfBirthErrorToShow(parsed: DateOfBirthParse, touched: boolean): string | null {
  if (parsed.status === "partial" && !touched) return null
  return dateOfBirthError(parsed)
}
