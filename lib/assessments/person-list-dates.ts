/**
 * Person-list ages and years stay stored as numbers.
 * The shared date tools speak partial dates, so convert at the edge.
 */

import { assessAge, yearFromTypedAge } from "@/lib/dates/age"
import { parsePartialDate } from "@/lib/dates/partial-date"

/** Year shown for a stored age. Null when the age cannot become a year. */
export function personAgeToFlexibleDate(age: number | undefined, asOf: string): string {
  if (age == null) return ""
  return yearFromTypedAge(age, { kind: "today", asOf }) ?? ""
}

/**
 * Age stored for a picked date. Exact and approximate readings store their years.
 * An ambiguous reading stores the higher age, so one number is kept.
 * Ages outside 0–120 are left unset, matching the person-list parser.
 */
export function flexibleDateToPersonAge(value: string, asOf: string): number | undefined {
  const reading = assessAge(parsePartialDate(value), parsePartialDate(asOf), "person")
  const years =
    reading.kind === "exact" || reading.kind === "approximate"
      ? reading.years
      : reading.kind === "ambiguous"
        ? reading.high
        : null
  if (years == null || years < 0 || years > 120) return undefined
  return years
}

/** True when the year worked out from a stored age gives that same age back. */
export function storedAgeRoundTrips(age: number, asOf: string): boolean {
  const date = personAgeToFlexibleDate(age, asOf)
  return date !== "" && flexibleDateToPersonAge(date, asOf) === age
}

export function yearNumberToFlexibleDate(year: number | undefined): string {
  return year == null ? "" : String(year)
}

export function flexibleDateToYearNumber(value: string): number | undefined {
  const year = parsePartialDate(value).year
  return year == null ? undefined : year
}
