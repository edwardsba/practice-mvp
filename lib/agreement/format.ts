import { formatInTimeZone } from "date-fns-tz"

import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"

/**
 * e.g. "18 Dec 2026, 8:21 am AEDT"
 * Uses Intl for the short zone name (AEDT/AEST); date-fns-tz zzz yields GMT+11.
 */
export function formatAgreementAcceptedAt(acceptedAt: Date): string {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: PRACTICE_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).formatToParts(acceptedAt)

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  const day = get("day")
  const month = get("month")
  const year = get("year")
  const hour = get("hour")
  const minute = get("minute")
  const dayPeriod = get("dayPeriod").toLowerCase()
  const zone = get("timeZoneName")

  return `${day} ${month} ${year}, ${hour}:${minute} ${dayPeriod} ${zone}`
}

/** Sydney calendar date for PDF filenames, e.g. "2026-12-18". */
export function agreementAcceptedFilenameDate(acceptedAt: Date): string {
  return formatInTimeZone(acceptedAt, PRACTICE_TIMEZONE, "yyyy-MM-dd")
}

export function agreementPdfFilename(
  versionNumber: number,
  acceptedAt: Date
): string {
  return `Client agreement v${versionNumber} accepted ${agreementAcceptedFilenameDate(acceptedAt)}.pdf`
}
