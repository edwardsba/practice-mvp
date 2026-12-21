"use client"

import { useState } from "react"

import {
  allMonthChoices,
  daysThrough,
  YearMonthDaySelects,
} from "@/components/shared/date-fields/year-month-day-selects"
import { agePrecisionNote, assessAge } from "@/lib/dates/age"
import { flexibleYearAgeRows, storedYearFromPick } from "@/lib/dates/flexible-year-age"
import {
  formatPartialDate,
  parsePartialDate,
  type PartialDate,
} from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

const boxClassName =
  "flex min-h-11 min-w-0 flex-1 items-center rounded-lg border border-input px-2.5 text-base lg:text-sm"

/**
 * Partial date. Year and age are picked from one dial; month and day stay optional.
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
  const selected = rows.find((row) => row.year === parsed.year)
  const [filledFrom, setFilledFrom] = useState<"year" | "age" | null>(null)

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
    commit({ year, month: parsed.month, day: parsed.month == null ? null : parsed.day })
  }

  const yearShown = parsed.year != null ? String(parsed.year) : ""
  const ageShown =
    selected?.ageLabel ||
    (parsed.year == null && legacyAge.trim() ? legacyAge.trim() : "")
  const yearHint =
    reading?.kind === "before_birth" && mode === "client-at-event"
      ? "Before client was born"
      : reading && ageAvailable
        ? agePrecisionNote(reading)
        : undefined
  const ageCaption = mode === "person" ? "Age now" : "Client's age"
  const dialLabel =
    mode === "person"
      ? `${dateLabel} year or age now`
      : `${dateLabel} year or client's age`

  const monthDay = (
    <>
      <select
        id={`${id}-month`}
        aria-label={`${dateLabel} month`}
        className={cn(
          "flex min-h-11 w-0 min-w-0 flex-1 basis-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm dark:bg-input/30",
          parsed.month == null ? "text-muted-foreground" : "text-foreground"
        )}
        disabled={disabled || parsed.year == null}
        value={parsed.month == null ? "" : String(parsed.month)}
        onChange={(event) => {
          if (parsed.year == null) return
          const month = event.target.value === "" ? null : Number(event.target.value)
          commit({ year: parsed.year, month, day: month == null ? null : parsed.day })
        }}
      >
        <option value="" className="text-foreground">
          Month
        </option>
        {allMonthChoices().map((choice) => (
          <option key={choice.label} value={choice.value} className="text-foreground">
            {choice.label}
          </option>
        ))}
      </select>
      <select
        id={`${id}-day`}
        aria-label={`${dateLabel} day`}
        className={cn(
          "flex min-h-11 w-0 min-w-0 flex-1 basis-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm dark:bg-input/30",
          parsed.day == null ? "text-muted-foreground" : "text-foreground"
        )}
        disabled={disabled || parsed.year == null || parsed.month == null}
        value={parsed.day == null ? "" : String(parsed.day)}
        onChange={(event) => {
          if (parsed.year == null || parsed.month == null) return
          const day = event.target.value === "" ? null : Number(event.target.value)
          commit({ year: parsed.year, month: parsed.month, day })
        }}
      >
        <option value="" className="text-foreground">
          Day
        </option>
        {daysThrough(31).map((day) => (
          <option key={day} value={day} className="text-foreground">
            {String(day).padStart(2, "0")}
          </option>
        ))}
      </select>
    </>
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
          days={daysThrough(31)}
          disabled={disabled}
          onYearChange={(year) => pickYear(year)}
          onMonthChange={(month) => {
            if (parsed.year == null) return
            commit({ year: parsed.year, month, day: month == null ? null : parsed.day })
          }}
          onDayChange={(day) => {
            if (parsed.year == null || parsed.month == null) return
            commit({ year: parsed.year, month: parsed.month, day })
          }}
        />
      ) : (
        <div className="min-w-0 space-y-2">
          <div className="min-w-0">
            <div
              className="relative min-w-0"
              onPointerDown={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect()
                setFilledFrom(event.clientX - bounds.left < bounds.width / 2 ? "year" : "age")
              }}
            >
              <div className="flex min-w-0 items-start gap-2" aria-hidden>
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      boxClassName,
                      filledFrom === "age" ? "bg-muted" : "bg-transparent",
                      yearShown ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {yearShown || "Year"}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Year</p>
                </div>
                {ageAvailable ? (
                  <>
                    <span className="flex min-h-11 items-center text-muted-foreground" aria-hidden>
                      ⇄
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          boxClassName,
                          filledFrom === "year" ? "bg-muted" : "bg-transparent",
                          ageShown ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {ageShown || "Age"}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{ageCaption}</p>
                    </div>
                  </>
                ) : null}
              </div>
              <select
                id={`${id}-year`}
                aria-label={ageAvailable ? dialLabel : `${dateLabel} year`}
                disabled={disabled}
                className="absolute inset-x-0 top-0 min-h-11 w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                value={parsed.year == null ? "" : String(parsed.year)}
                onChange={(event) => {
                  pickYear(event.target.value === "" ? null : Number(event.target.value))
                }}
              >
                <option value="">Year</option>
                {rows.map((row) => (
                  <option key={row.year} value={row.year}>
                    {row.dialLabel}
                  </option>
                ))}
              </select>
            </div>
            {ageAvailable ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Pick a year or an age. The other fills in.
              </p>
            ) : null}
            {needsBirthDate ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Add the client&apos;s date of birth to pick by age.
              </p>
            ) : null}
          </div>
          <div className="flex min-w-0 gap-2">{monthDay}</div>
        </div>
      )}
      {yearHint ? <p className="mt-1 text-xs text-muted-foreground">{yearHint}</p> : null}
    </fieldset>
  )
}
