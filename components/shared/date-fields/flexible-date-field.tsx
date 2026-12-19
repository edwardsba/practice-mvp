"use client"

import { useState } from "react"

import {
  allMonthChoices,
  daysThrough,
  YearMonthDaySelects,
  yearChoices,
} from "@/components/shared/date-fields/year-month-day-selects"
import { Input } from "@/components/ui/input"
import { agePrecisionNote, assessAge, typedAgeMatches, yearFromTypedAge } from "@/lib/dates/age"
import {
  formatPartialDate,
  parsePartialDate,
  type PartialDate,
} from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

const mobileControlClassName = "text-base lg:text-sm"

function isWholeAge(text: string): boolean {
  return /^\d{1,3}$/.test(text) && Number(text) <= 130
}

/**
 * Partial date as Year / Month / Day on one line.
 * Person and client-at-event modes accept an age typed into Year (fills the year;
 * age is never stored). There is no separate Age box.
 */
export function FlexibleDateField({
  id,
  dateLabel,
  value,
  onChange,
  mode,
  clientDateOfBirth = null,
  legacyAge = "",
}: {
  id: string
  dateLabel: string
  value: string
  onChange: (value: string) => void
  mode: "person" | "client-at-event" | "date-only"
  clientDateOfBirth?: string | null
  /** Shown when a legacy age-only value could not be converted. */
  legacyAge?: string
}) {
  const asOf = todayDateString()
  const parsed = parsePartialDate(value)
  const asOfParts = parsePartialDate(asOf)
  const birthParts = parsePartialDate(clientDateOfBirth ?? "")
  const reading =
    mode === "person"
      ? assessAge(parsed, asOfParts, "person")
      : mode === "client-at-event"
        ? assessAge(parsed, birthParts, "client-at-event")
        : null
  const ageDisabled = mode === "client-at-event" && birthParts.year == null
  const [yearDraft, setYearDraft] = useState<string | null>(null)
  const ageCapable = mode === "person" || mode === "client-at-event"

  function commit(next: PartialDate) {
    setYearDraft(null)
    onChange(formatPartialDate(next))
  }

  function applyYearOrAge(raw: string) {
    const text = raw.trim()
    if (text === "") {
      setYearDraft(null)
      commit({ year: null, month: null, day: null })
      return
    }
    if (/^\d{4}$/.test(text)) {
      const year = Number(text)
      setYearDraft(null)
      commit({ year, month: parsed.month, day: parsed.month == null ? null : parsed.day })
      return
    }
    if (!ageCapable || !isWholeAge(text)) {
      setYearDraft(raw)
      return
    }
    if (ageDisabled) {
      setYearDraft(raw)
      return
    }
    const age = Number(text)
    if (reading && typedAgeMatches(reading, age)) {
      setYearDraft(reading.kind === "ambiguous" ? String(age) : null)
      return
    }
    const year =
      mode === "person"
        ? yearFromTypedAge(age, { kind: "today", asOf })
        : yearFromTypedAge(age, { kind: "since-birth", birthDate: clientDateOfBirth ?? "" })
    if (year == null) {
      setYearDraft(raw)
      return
    }
    setYearDraft(null)
    onChange(year)
  }

  const through = asOfParts.year ?? new Date().getFullYear()
  const years = yearChoices(parsed.year, through)
  const yearShown =
    yearDraft ??
    (parsed.year != null
      ? String(parsed.year)
      : ageCapable && legacyAge.trim()
        ? legacyAge.trim()
        : "")
  const yearHint =
    yearDraft != null && yearDraft.trim() !== "" && !/^\d{4}$/.test(yearDraft.trim()) && !isWholeAge(yearDraft.trim())
      ? "Enter a year or an age between 0 and 130"
      : ageDisabled
        ? "The client's date of birth is needed to enter by age."
        : reading?.kind === "before_birth" && mode === "client-at-event"
          ? "Before client was born"
          : reading && ageCapable
            ? agePrecisionNote(reading)
            : undefined

  return (
    <fieldset className="mx-0 w-full min-w-0 border-0 p-0">
      <legend className="mb-1.5 block w-full p-0 text-sm leading-none font-medium">{dateLabel}</legend>
      <div className="flex min-w-0 gap-2">
        {ageCapable ? (
          <Input
            id={`${id}-year`}
            list={`${id}-year-list`}
            aria-label={`${dateLabel} year or age`}
            className={cn(mobileControlClassName, "min-h-11 w-0 min-w-0 flex-1 basis-0 px-2.5")}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Year or age"
            value={yearShown}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const raw = event.target.value
              if (raw === "" || /^\d{0,4}$/.test(raw)) {
                if (raw === "" || /^\d{4}$/.test(raw) || (isWholeAge(raw) && raw.length <= 3)) {
                  applyYearOrAge(raw)
                  return
                }
                setYearDraft(raw)
                return
              }
              setYearDraft(raw)
            }}
            onBlur={() => {
              if (yearDraft != null) applyYearOrAge(yearDraft)
            }}
          />
        ) : (
          <YearMonthDaySelects
            id={id}
            yearAriaLabel={`${dateLabel} year`}
            monthAriaLabel={`${dateLabel} month`}
            dayAriaLabel={`${dateLabel} day`}
            year={parsed.year}
            month={parsed.month}
            day={parsed.day}
            years={years}
            months={allMonthChoices()}
            days={daysThrough(31)}
            onYearChange={(year) => {
              if (year == null) {
                commit({ year: null, month: null, day: null })
                return
              }
              commit({ year, month: parsed.month, day: parsed.month == null ? null : parsed.day })
            }}
            onMonthChange={(month) => {
              if (parsed.year == null) return
              commit({ year: parsed.year, month, day: month == null ? null : parsed.day })
            }}
            onDayChange={(day) => {
              if (parsed.year == null || parsed.month == null) return
              commit({ year: parsed.year, month: parsed.month, day })
            }}
          />
        )}
        {ageCapable ? (
          <datalist id={`${id}-year-list`}>
            {years.map((year) => (
              <option key={year} value={String(year)} />
            ))}
          </datalist>
        ) : null}
        {ageCapable ? (
          <>
            <select
              id={`${id}-month`}
              aria-label={`${dateLabel} month`}
              className={cn(
                "flex min-h-11 w-0 min-w-0 flex-1 basis-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm dark:bg-input/30",
                parsed.month == null ? "text-muted-foreground" : "text-foreground"
              )}
              disabled={parsed.year == null}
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
              disabled={parsed.year == null || parsed.month == null}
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
        ) : null}
      </div>
      {yearHint ? <p className="mt-1 text-xs text-muted-foreground">{yearHint}</p> : null}
    </fieldset>
  )
}
