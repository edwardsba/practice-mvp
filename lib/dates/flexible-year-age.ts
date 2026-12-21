import { assessAge, displayedAge } from "@/lib/dates/age"
import { parsePartialDate } from "@/lib/dates/partial-date"

export type FlexibleDateMode = "person" | "client-at-event" | "date-only"

export type YearAgeRow = {
  year: number
  yearLabel: string
  ageLabel: string
  /** Open-dial label. Year only when no age can be shown. */
  dialLabel: string
}

function yearsNewestFirst(from: number, to: number, selected: number | null): number[] {
  const start = Math.min(from, to)
  const end = Math.max(from, to)
  const years: number[] = []
  for (let year = end; year >= start; year -= 1) years.push(year)
  if (selected != null && !years.includes(selected)) years.push(selected)
  return years.sort((a, b) => b - a)
}

/** date-only keeps the previous year list: this year back 130 years. */
export function flexibleYearChoices(
  mode: FlexibleDateMode,
  selected: number | null,
  thisYear: number,
  birthYear: number | null
): number[] {
  if (mode === "client-at-event" && birthYear != null) {
    return yearsNewestFirst(birthYear, thisYear, selected)
  }
  if (mode === "person") {
    return yearsNewestFirst(thisYear - 120, thisYear, selected)
  }
  return yearsNewestFirst(thisYear - 130, thisYear, selected)
}

function ageForYear(
  year: number,
  mode: "person" | "client-at-event",
  asOf: string,
  clientDateOfBirth: string | null,
  selected: { year: number | null; month: number | null; day: number | null }
): string {
  const entered =
    selected.year === year
      ? { year, month: selected.month, day: selected.day }
      : { year, month: null, day: null }
  const reference = mode === "person" ? parsePartialDate(asOf) : parsePartialDate(clientDateOfBirth ?? "")
  return displayedAge(assessAge(entered, reference, mode))
}

/**
 * Year and age rows for the flexible date dial.
 * A year-only row is approximate. The selected year uses the stored month and day,
 * so a full date gives an exact age. The age is never stored.
 */
export function flexibleYearAgeRows(input: {
  mode: FlexibleDateMode
  value: string
  asOf: string
  clientDateOfBirth?: string | null
}): YearAgeRow[] {
  const parsed = parsePartialDate(input.value)
  const thisYear = parsePartialDate(input.asOf).year ?? new Date().getFullYear()
  const birthYear = parsePartialDate(input.clientDateOfBirth ?? "").year
  const years = flexibleYearChoices(input.mode, parsed.year, thisYear, birthYear)
  const showAge =
    input.mode === "person" || (input.mode === "client-at-event" && birthYear != null)

  return years.map((year) => {
    const yearLabel = String(year)
    if (!showAge || input.mode === "date-only") {
      return { year, yearLabel, ageLabel: "", dialLabel: yearLabel }
    }
    const age = ageForYear(
      year,
      input.mode,
      input.asOf,
      input.clientDateOfBirth ?? null,
      parsed
    )
    const ageLabel = age
    const dialLabel =
      input.mode === "person"
        ? age
          ? `${yearLabel} · ${age} now`
          : yearLabel
        : age
          ? `${yearLabel} · aged ${age}`
          : yearLabel
    return { year, yearLabel, ageLabel, dialLabel }
  })
}

/** Picking a dial row stores only the year. Month and day stay only when a year was already saved. */
export function storedYearFromPick(year: number | null): string {
  if (year == null) return ""
  return String(year)
}
