"use client"

import type { FocusEvent } from "react"

import { MONTH_LABELS } from "@/lib/dates/partial-date"
import { cn } from "@/lib/utils"

export const dateSelectClassName =
  "flex min-h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm dark:bg-input/30"

/** Years from `through` back `span` years, newest first. A saved year outside that range is kept. */
export function yearChoices(selected: number | null, through: number, span = 130): number[] {
  const start = through - span
  const years: number[] = []
  for (let year = through; year >= start; year -= 1) years.push(year)
  if (selected != null && !years.includes(selected)) years.push(selected)
  return years.sort((a, b) => b - a)
}

export function YearMonthDaySelects({
  id,
  yearAriaLabel,
  monthAriaLabel,
  dayAriaLabel,
  year,
  month,
  day,
  years,
  months,
  days,
  disabled,
  invalid,
  dayLabel = "padded",
  selectClassName = "w-0 min-w-0 flex-1 basis-0",
  onYearChange,
  onMonthChange,
  onDayChange,
  onBlur,
}: {
  id: string
  yearAriaLabel: string
  monthAriaLabel: string
  dayAriaLabel: string
  year: number | null
  month: number | null
  day: number | null
  years: number[]
  months: { value: number; label: string }[]
  days: number[]
  disabled?: boolean
  invalid?: boolean
  dayLabel?: "padded" | "plain"
  selectClassName?: string
  onYearChange: (year: number | null) => void
  onMonthChange: (month: number | null) => void
  onDayChange: (day: number | null) => void
  onBlur?: (event: FocusEvent<HTMLSelectElement>) => void
}) {
  const tone = invalid ? "border-destructive" : ""
  return (
    <div className="flex min-w-0 gap-2">
      <select
        id={`${id}-year`}
        aria-label={yearAriaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={cn(
          dateSelectClassName,
          selectClassName,
          tone,
          year == null ? "text-muted-foreground" : "text-foreground"
        )}
        value={year == null ? "" : String(year)}
        onChange={(event) => onYearChange(event.target.value === "" ? null : Number(event.target.value))}
        onBlur={onBlur}
      >
        <option value="" className="text-foreground">
          Year
        </option>
        {years.map((choice) => (
          <option key={choice} value={choice} className="text-foreground">
            {choice}
          </option>
        ))}
      </select>
      <select
        id={`${id}-month`}
        aria-label={monthAriaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled || year == null}
        className={cn(
          dateSelectClassName,
          selectClassName,
          tone,
          month == null ? "text-muted-foreground" : "text-foreground"
        )}
        value={month == null ? "" : String(month)}
        onChange={(event) => onMonthChange(event.target.value === "" ? null : Number(event.target.value))}
        onBlur={onBlur}
      >
        <option value="" className="text-foreground">
          Month
        </option>
        {months.map((choice) => (
          <option key={choice.value} value={choice.value} className="text-foreground">
            {choice.label}
          </option>
        ))}
      </select>
      <select
        id={`${id}-day`}
        aria-label={dayAriaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled || year == null || month == null}
        className={cn(
          dateSelectClassName,
          selectClassName,
          tone,
          day == null ? "text-muted-foreground" : "text-foreground"
        )}
        value={day == null ? "" : String(day)}
        onChange={(event) => onDayChange(event.target.value === "" ? null : Number(event.target.value))}
        onBlur={onBlur}
      >
        <option value="" className="text-foreground">
          Day
        </option>
        {days.map((choice) => (
          <option key={choice} value={choice} className="text-foreground">
            {dayLabel === "padded" ? String(choice).padStart(2, "0") : String(choice)}
          </option>
        ))}
      </select>
    </div>
  )
}

export function allMonthChoices(): { value: number; label: string }[] {
  return MONTH_LABELS.map((label, index) => ({ value: index + 1, label }))
}

export function daysThrough(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1)
}
