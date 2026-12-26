"use client"

import { useState } from "react"

import {
  allMonthChoices,
  YearMonthDaySelects,
  yearChoicesForward,
} from "@/components/shared/date-fields/year-month-day-selects"
import { FieldError } from "@/components/shared/messages"
import { Label } from "@/components/ui/label"
import { todayDateString } from "@/lib/dates/practice-time"
import { requiredStarLook } from "@/lib/ui/message-look"

function parseMonthYear(value: string): { year: number | null; month: number | null } {
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim())
  if (!match) return { year: null, month: null }
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return { year, month: null }
  return { year, month }
}

function storedMonthYear(year: number | null, month: number | null): string {
  if (year == null || month == null) return ""
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`
}

/** True when a YYYY-MM expiry is before the practice's current month. */
export function monthYearHasExpired(value: string, today = todayDateString()): boolean {
  const parsed = parseMonthYear(value)
  if (parsed.year == null || parsed.month == null) return false
  const current = parseMonthYear(today.slice(0, 7))
  if (current.year == null || current.month == null) return false
  return parsed.year < current.year || (parsed.year === current.year && parsed.month < current.month)
}

/**
 * Month and year, in the order printed on a Medicare card.
 * Stores YYYY-MM. An expired month is allowed.
 */
export function MonthYearField({
  id,
  label,
  value,
  onChange,
  name,
  hideLabel = false,
  disabled,
  invalid,
  required,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  name?: string
  hideLabel?: boolean
  disabled?: boolean
  invalid?: boolean
  required?: boolean
  error?: string | null
}) {
  const parsed = parseMonthYear(value)
  const [month, setMonth] = useState<number | null>(parsed.month)
  const [year, setYear] = useState<number | null>(parsed.year)
  const today = todayDateString()
  const thisYear = Number(today.slice(0, 4))
  const stored = storedMonthYear(year, month)
  const expired = monthYearHasExpired(stored, today)
  const showInvalid = Boolean(invalid || error)
  const helpLine = expired ? "This card has expired." : null

  function emit(nextMonth: number | null, nextYear: number | null) {
    setMonth(nextMonth)
    setYear(nextYear)
    onChange(storedMonthYear(nextYear, nextMonth))
  }

  return (
    <div className="min-w-0 space-y-1.5">
      {hideLabel ? null : (
        <Label htmlFor={`${id}-month`}>
          {label}
          {required ? (
            <span className={requiredStarLook} aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </Label>
      )}
      {name ? <input type="hidden" name={name} value={stored} /> : null}
      <YearMonthDaySelects
        id={id}
        yearAriaLabel={`${label} year`}
        monthAriaLabel={`${label} month`}
        year={year}
        month={month}
        years={yearChoicesForward(year, thisYear)}
        months={allMonthChoices()}
        disabled={disabled}
        invalid={showInvalid}
        showDay={false}
        order="month-year"
        monthRequiresYear={false}
        onYearChange={(nextYear) => emit(month, nextYear)}
        onMonthChange={(nextMonth) => emit(nextMonth, year)}
      />
      {error ? (
        <FieldError>{error}</FieldError>
      ) : helpLine ? (
        <p className="text-xs text-muted-foreground">{helpLine}</p>
      ) : null}
    </div>
  )
}
