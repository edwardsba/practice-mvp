"use client"

import { Dropdown } from "@/components/shared/fields/dropdown"
import {
  allMonthChoices,
  daysInMonthChoices,
  YearMonthDaySelects,
} from "@/components/shared/date-fields/year-month-day-selects"
import { assessAge } from "@/lib/dates/age"
import { flexibleYearAgeRows, storedYearFromPick } from "@/lib/dates/flexible-year-age"
import {
  daysInMonth,
  formatPartialDate,
  parsePartialDate,
  type PartialDate,
} from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"

function clearDayIfImpossible(
  year: number | null,
  month: number | null,
  day: number | null
): number | null {
  if (year == null || month == null || day == null) return day
  if (day < 1 || day > daysInMonth(year, month)) return null
  return day
}

/**
 * Partial date. Year and age are picked from linked lists; month and day stay optional.
 * Only the date is stored. The age is never stored.
 */
export function FlexibleDateField({
  id,
  dateLabel,
  value,
  onChange,
  mode,
  clientDateOfBirth = null,
  legacyAge = "",
  disabled = false,
  error = null,
  hint,
}: {
  id: string
  dateLabel: string
  value: string
  onChange: (value: string) => void
  mode: "person" | "client-at-event" | "date-only"
  clientDateOfBirth?: string | null
  /** Shown when a legacy age-only value could not be converted. */
  legacyAge?: string
  disabled?: boolean
  error?: string | null
  hint?: string
}) {
  const asOf = todayDateString()
  const parsed = parsePartialDate(value)
  const birthParts = parsePartialDate(clientDateOfBirth ?? "")
  const reading =
    mode === "person"
      ? assessAge(parsed, parsePartialDate(asOf), "person")
      : mode === "client-at-event"
        ? assessAge(parsed, birthParts, "client-at-event")
        : null
  const ageAvailable =
    mode === "person" || (mode === "client-at-event" && birthParts.year != null)
  const needsBirthDate = mode === "client-at-event" && birthParts.year == null
  const rows = flexibleYearAgeRows({ mode, value, asOf, clientDateOfBirth })
  const days = daysInMonthChoices(parsed.year, parsed.month)
  const showInvalid = Boolean(error)

  function commit(next: PartialDate) {
    onChange(formatPartialDate(next))
  }

  function pickYear(year: number | null) {
    if (year == null) {
      commit({ year: null, month: null, day: null })
      return
    }
    if (parsed.year == null) {
      onChange(storedYearFromPick(year))
      return
    }
    const month = parsed.month
    const day = clearDayIfImpossible(year, month, parsed.day)
    commit({ year, month, day: month == null ? null : day })
  }

  function ageOptionLabel(ageLabel: string): string {
    if (!ageLabel) return ""
    return mode === "client-at-event" ? `aged ${ageLabel}` : ageLabel
  }

  const approximate =
    reading?.kind === "approximate" || reading?.kind === "ambiguous"
  const helpLine = (() => {
    if (needsBirthDate) return "Add the client's date of birth to pick by age."
    if (reading?.kind === "before_birth" && mode === "client-at-event") {
      return "Before client was born"
    }
    if (ageAvailable) {
      return `Pick a year or an age; the other fills in.${approximate ? " Approximate." : ""}`
    }
    if (legacyAge.trim() && parsed.year == null) {
      return `Previously entered: ${legacyAge.trim()}`
    }
    return hint?.trim() || null
  })()

  const monthSelect = (
    <Dropdown
      id={`${id}-month`}
      ariaLabel={`${dateLabel} month`}
      invalid={showInvalid}
      disabled={disabled || parsed.year == null}
      empty={parsed.month == null}
      value={parsed.month == null ? "" : String(parsed.month)}
      onChange={(next) => {
        if (parsed.year == null) return
        const month = next === "" ? null : Number(next)
        commit({
          year: parsed.year,
          month,
          day: month == null ? null : clearDayIfImpossible(parsed.year, month, parsed.day),
        })
      }}
    >
      <option value="">Month</option>
      {allMonthChoices().map((choice) => (
        <option key={choice.label} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </Dropdown>
  )

  const daySelect = (
    <Dropdown
      id={`${id}-day`}
      ariaLabel={`${dateLabel} day`}
      invalid={showInvalid}
      disabled={disabled || parsed.year == null || parsed.month == null}
      empty={parsed.day == null}
      value={parsed.day == null ? "" : String(parsed.day)}
      onChange={(next) => {
        if (parsed.year == null || parsed.month == null) return
        const day = next === "" ? null : Number(next)
        commit({ year: parsed.year, month: parsed.month, day })
      }}
    >
      <option value="">Day</option>
      {days.map((day) => (
        <option key={day} value={day}>
          {String(day).padStart(2, "0")}
        </option>
      ))}
    </Dropdown>
  )

  const yearSelect = (
    <Dropdown
      id={`${id}-year`}
      ariaLabel={`${dateLabel} year`}
      invalid={showInvalid}
      disabled={disabled}
      empty={parsed.year == null}
      value={parsed.year == null ? "" : String(parsed.year)}
      onChange={(next) => {
        pickYear(next === "" ? null : Number(next))
      }}
    >
      <option value="">Year</option>
      {rows.map((row) => (
        <option key={row.year} value={row.year}>
          {row.yearLabel}
        </option>
      ))}
    </Dropdown>
  )

  return (
    <fieldset className="mx-0 w-full min-w-0 border-0 p-0">
      <legend className="mb-1.5 block w-full p-0 text-sm leading-none font-medium">{dateLabel}</legend>
      {mode === "date-only" ? (
        <YearMonthDaySelects
          id={id}
          yearAriaLabel={`${dateLabel} year`}
          monthAriaLabel={`${dateLabel} month`}
          dayAriaLabel={`${dateLabel} day`}
          year={parsed.year}
          month={parsed.month}
          day={parsed.day}
          years={rows.map((row) => row.year)}
          months={allMonthChoices()}
          days={days}
          disabled={disabled}
          invalid={showInvalid}
          onYearChange={(year) => pickYear(year)}
          onMonthChange={(month) => {
            if (parsed.year == null) return
            commit({
              year: parsed.year,
              month,
              day: month == null ? null : clearDayIfImpossible(parsed.year, month, parsed.day),
            })
          }}
          onDayChange={(day) => {
            if (parsed.year == null || parsed.month == null) return
            commit({ year: parsed.year, month: parsed.month, day })
          }}
        />
      ) : (
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <div className={!ageAvailable ? "col-span-2 min-w-0" : "min-w-0"}>{yearSelect}</div>
          {ageAvailable ? (
            <div className="min-w-0">
              <Dropdown
                id={`${id}-age`}
                ariaLabel={mode === "person" ? `${dateLabel} age now` : `${dateLabel} client's age`}
                invalid={showInvalid}
                disabled={disabled}
                empty={parsed.year == null && !legacyAge.trim()}
                value={parsed.year == null ? "" : String(parsed.year)}
                onChange={(next) => {
                  pickYear(next === "" ? null : Number(next))
                }}
              >
                <option value="">Age</option>
                {rows.map((row) => (
                  <option key={row.year} value={row.year}>
                    {ageOptionLabel(row.ageLabel)}
                  </option>
                ))}
              </Dropdown>
            </div>
          ) : null}
          <div className="min-w-0">{monthSelect}</div>
          <div className="min-w-0">{daySelect}</div>
        </div>
      )}
      {error ? (
        <p className="mt-1 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : helpLine ? (
        <p className="mt-1 text-xs text-muted-foreground">{helpLine}</p>
      ) : null}
    </fieldset>
  )
}
