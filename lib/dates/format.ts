import { displayedAge, type AgeReading } from "@/lib/dates/age"
import {
  formatPartialDate,
  MONTH_LABELS,
  parsePartialDate,
  precisionForPartialDate,
} from "@/lib/dates/partial-date"
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"
import { formatTimeLabel } from "@/lib/dates/time"

function parseDateOnly(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day }
}

function localDate(parts: { year: number; month: number; day: number }): Date {
  return new Date(parts.year, parts.month - 1, parts.day)
}

/** 20 Dec 2026 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return ""
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ""
    return value.toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: PRACTICE_TIMEZONE,
    })
  }
  const parts = parseDateOnly(value)
  if (!parts) return ""
  return localDate(parts).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

/** 2:30 pm */
export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return ""
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ""
    const parts = new Intl.DateTimeFormat("en-AU", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: PRACTICE_TIMEZONE,
    }).formatToParts(value)
    const hour = parts.find((part) => part.type === "hour")?.value ?? ""
    const minute = parts.find((part) => part.type === "minute")?.value ?? ""
    const dayPeriod = (parts.find((part) => part.type === "dayPeriod")?.value ?? "").toLowerCase()
    return `${hour}:${minute} ${dayPeriod}`.trim()
  }
  return formatTimeLabel(value)
}

/** 20 Dec 2026, 2:30 pm */
export function formatDateTime(
  value: string | Date | null | undefined,
  time?: string | null
): string {
  if (!value) return ""
  if (typeof value === "string" && time) {
    const date = formatDate(value)
    const clock = formatTime(time)
    if (!date) return ""
    return clock ? `${date}, ${clock}` : date
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const day = date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: PRACTICE_TIMEZONE,
  })
  const clock = formatTime(date)
  return clock ? `${day}, ${clock}` : day
}

/** Dec 2026 */
export function formatMonth(value: string | null | undefined): string {
  if (!value) return ""
  const parsed = parsePartialDate(value)
  if (parsed.year == null) return ""
  if (parsed.month == null) return String(parsed.year)
  return `${MONTH_LABELS[parsed.month - 1]} ${parsed.year}`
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
 * 3 Feb – 30 Jun 2026 · 1 Jul 2026 – ongoing · 12 Dec 2026 when start and end
 * are the same day.
 */
export function formatRange(
  start: string | null | undefined,
  end: string | null | undefined
): string {
  const startText = (start ?? "").trim()
  const endText = (end ?? "").trim()
  if (!startText && !endText) return ""
  if (startText && endText && startText === endText) return formatRangeSide(startText)
  const startLabel = startText ? formatRangeSide(startText) : ""
  if (!endText) {
    return startLabel ? `${startLabel} – ongoing` : "ongoing"
  }
  const endLabel = formatRangeSide(endText)
  if (!startLabel) return endLabel
  const startParts = parseDateOnly(startText)
  const endParts = parseDateOnly(endText)
  if (startParts && endParts && startParts.year === endParts.year) {
    const startShort = localDate(startParts).toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
    })
    return `${startShort} – ${endLabel}`
  }
  return `${startLabel} – ${endLabel}`
}
