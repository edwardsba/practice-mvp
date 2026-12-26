"use client"

import type { FocusEvent } from "react"

import { Dropdown } from "@/components/shared/fields/dropdown"
import { daysInMonth, MONTH_LABELS } from "@/lib/dates/partial-date"

export { daysInMonth }

/** Years from `through` back `span` years, newest first. A saved year outside that range is kept. */
export function yearChoices(selected: number | null, through: number, span = 130): number[] {
  const start = through - span
  const years: number[] = []
  for (let year = through; year >= start; year -= 1) years.push(year)
  if (selected != null && !years.includes(selected)) years.push(selected)
  return years.sort((a, b) => b - a)
}

/** Years from `from` forward `span` years. A saved year outside that range is kept. */
export function yearChoicesForward(selected: number | null, from: number, span = 12): number[] {
  const years: number[] = []
  for (let year = from; year <= from + span; year += 1) years.push(year)
  if (selected != null && !years.includes(selected)) years.push(selected)
  return years.sort((a, b) => a - b)
}

export function YearMonthDaySelects({
  id,
  yearAriaLabel,
  monthAriaLabel,
  dayAriaLabel = "Day",
  year,
  month,
  day = null,
  years,
  months,
  days = [],
  disabled,
  invalid,
  dayLabel = "padded",
  showDay = true,
  order = "year-month-day",
  monthRequiresYear = true,
  onYearChange,
  onMonthChange,
  onDayChange,
  onBlur,
}: {
  id: string
  yearAriaLabel: string
  monthAriaLabel: string
  dayAriaLabel?: string
  year: number | null
  month: number | null
  day?: number | null
  years: number[]
  months: { value: number; label: string }[]
  days?: number[]
  disabled?: boolean
  invalid?: boolean
  dayLabel?: "padded" | "plain"
  /** Month-and-year fields leave the Day select out. */
  showDay?: boolean
  order?: "year-month-day" | "month-year"
  /** Date of birth waits for a year before Month. Card expiry does not. */
  monthRequiresYear?: boolean
  onYearChange: (year: number | null) => void
  onMonthChange: (month: number | null) => void
  onDayChange?: (day: number | null) => void
  onBlur?: (event: FocusEvent<HTMLSelectElement>) => void
}) {
  const yearSelect = (
    <div className="min-w-0 flex-1">
      <Dropdown
        id={`${id}-year`}
        ariaLabel={yearAriaLabel}
        invalid={invalid}
        disabled={disabled}
        empty={year == null}
        value={year == null ? "" : String(year)}
        onChange={(next) => onYearChange(next === "" ? null : Number(next))}
        onBlur={onBlur}
      >
        <option value="">Year</option>
        {years.map((choice) => (
          <option key={choice} value={choice}>
            {choice}
          </option>
        ))}
      </Dropdown>
    </div>
  )
  const monthSelect = (
    <div className="min-w-0 flex-1">
      <Dropdown
        id={`${id}-month`}
        ariaLabel={monthAriaLabel}
        invalid={invalid}
        disabled={disabled || (monthRequiresYear && year == null)}
        empty={month == null}
        value={month == null ? "" : String(month)}
        onChange={(next) => onMonthChange(next === "" ? null : Number(next))}
        onBlur={onBlur}
      >
        <option value="">Month</option>
        {months.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </Dropdown>
    </div>
  )
  const daySelect = showDay ? (
    <div className="min-w-0 flex-1">
      <Dropdown
        id={`${id}-day`}
        ariaLabel={dayAriaLabel}
        invalid={invalid}
        disabled={disabled || year == null || month == null}
        empty={day == null}
        value={day == null ? "" : String(day)}
        onChange={(next) => onDayChange?.(next === "" ? null : Number(next))}
        onBlur={onBlur}
      >
        <option value="">Day</option>
        {days.map((choice) => (
          <option key={choice} value={choice}>
            {dayLabel === "padded" ? String(choice).padStart(2, "0") : String(choice)}
          </option>
        ))}
      </Dropdown>
    </div>
  ) : null

  return (
    <div className="flex min-w-0 gap-2">
      {order === "month-year" ? (
        <>
          {monthSelect}
          {yearSelect}
        </>
      ) : (
        <>
          {yearSelect}
          {monthSelect}
          {daySelect}
        </>
      )}
    </div>
  )
}

export function allMonthChoices(): { value: number; label: string }[] {
  return MONTH_LABELS.map((label, index) => ({ value: index + 1, label }))
}

export function daysThrough(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1)
}

/** Day list for a year and month. Empty until both parts are picked. */
export function daysInMonthChoices(year: number | null, month: number | null): number[] {
  if (year == null || month == null) return []
  return daysThrough(daysInMonth(year, month))
}
