import { parsePartialDate } from "@/lib/dates/partial-date"

export type AgeReading =
  | { kind: "none" }
  | { kind: "exact"; years: number }
  | { kind: "approximate"; years: number }
  | { kind: "ambiguous"; low: number; high: number }
  | { kind: "before_birth" }

type DateParts = { year: number | null; month: number | null; day: number | null }

function bounded(years: number, precise: "exact" | "approximate"): AgeReading {
  if (years < 0) return { kind: "before_birth" }
  if (years > 130) return { kind: "none" }
  return { kind: precise, years }
}

function ambiguousOrBefore(low: number, high: number): AgeReading {
  if (high < 0) return { kind: "before_birth" }
  if (high > 130 && low > 130) return { kind: "none" }
  return { kind: "ambiguous", low, high: Math.min(high, 130) }
}

function withYearOnlyAsJuly(parts: DateParts): { parts: DateParts; assumed: boolean } {
  if (parts.year != null && parts.month == null) {
    return { parts: { year: parts.year, month: 7, day: 1 }, assumed: true }
  }
  return { parts, assumed: false }
}

/**
 * Age from a partial date.
 * Person mode: `entered` is a date of birth and `reference` is today.
 * Client-at-event mode: `entered` is the event and `reference` is the client's date of birth.
 * A year-only date is 1 July of that year, and the age stays approximate.
 * A full date on both sides is exact. A known month or day reduces the year
 * difference by 1 when it falls before the reference anniversary. Year plus
 * month in the reference month is ambiguous, because the day is unknown.
 */
export function assessAge(entered: DateParts, reference: DateParts, mode: "person" | "client-at-event"): AgeReading {
  if (entered.year == null || reference.year == null) return { kind: "none" }
  const enteredUse = withYearOnlyAsJuly(entered)
  const referenceUse = withYearOnlyAsJuly(reference)
  const reading = assessAgeFromParts(enteredUse.parts, referenceUse.parts, mode)
  if ((enteredUse.assumed || referenceUse.assumed) && reading.kind === "exact") {
    return { kind: "approximate", years: reading.years }
  }
  return reading
}

function assessAgeFromParts(entered: DateParts, reference: DateParts, mode: "person" | "client-at-event"): AgeReading {
  if (entered.year == null || reference.year == null) return { kind: "none" }
  const diff = mode === "person" ? reference.year - entered.year : entered.year - reference.year
  if (entered.month == null || reference.month == null) return bounded(diff, "approximate")

  if (entered.month === reference.month && (entered.day == null || reference.day == null)) {
    return ambiguousOrBefore(diff - 1, diff)
  }

  let reduce = false
  if (entered.month !== reference.month) {
    const enteredIsLaterMonth = entered.month > reference.month
    reduce = mode === "person" ? enteredIsLaterMonth : !enteredIsLaterMonth
  } else {
    const enteredDay = entered.day ?? 1
    const referenceDay = reference.day ?? 1
    reduce = mode === "person" ? enteredDay > referenceDay : enteredDay < referenceDay
  }

  const years = diff - (reduce ? 1 : 0)
  const precise = entered.day != null && reference.day != null ? "exact" : "approximate"
  return bounded(years, precise)
}

export function typedAgeMatches(reading: AgeReading, age: number): boolean {
  if (reading.kind === "exact" || reading.kind === "approximate") return reading.years === age
  if (reading.kind === "ambiguous") return age === reading.high || (reading.low >= 0 && age === reading.low)
  return false
}

/** Shown wherever an age is displayed. Approximate ages keep a "~". */
export function displayedAge(reading: AgeReading): string {
  if (reading.kind === "exact") return String(reading.years)
  if (reading.kind === "approximate") return `~${reading.years}`
  if (reading.kind === "ambiguous") {
    if (reading.low < 0) return `could be before birth or ${reading.high}`
    return `could be ${reading.low} or ${reading.high}`
  }
  if (reading.kind === "before_birth") return "Before client was born"
  return ""
}

/** Short line under the age input. A full date has no line. */
export function agePrecisionNote(reading: AgeReading): string {
  if (reading.kind === "approximate" || reading.kind === "ambiguous") return "Approximate"
  return ""
}

/**
 * Typing an age stores only a year. `today` mode is age as of a calendar date
 * (relationship date of birth). `since-birth` mode is the client's age at an
 * event, which needs the client's own birth year.
 */
export function yearFromTypedAge(
  age: number,
  reference: { kind: "today"; asOf: string } | { kind: "since-birth"; birthDate: string }
): string | null {
  if (!Number.isInteger(age) || age < 0 || age > 130) return null
  if (reference.kind === "today") {
    const asOfYear = parsePartialDate(reference.asOf).year
    if (asOfYear == null) return null
    const year = asOfYear - age
    if (year < 1 || year > 9999) return null
    return String(year)
  }
  const birthYear = parsePartialDate(reference.birthDate).year
  if (birthYear == null) return null
  const year = birthYear + age
  if (year < 1 || year > 9999) return null
  return String(year)
}
