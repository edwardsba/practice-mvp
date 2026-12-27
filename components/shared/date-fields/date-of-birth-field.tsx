"use client"

import { useEffect, useRef, useState, type FocusEvent } from "react"

import { YearMonthDaySelects } from "@/components/shared/date-fields/year-month-day-selects"
import { FieldError } from "@/components/shared/messages"
import { Label } from "@/components/ui/label"
import { requiredStarLook } from "@/lib/ui/message-look"
import { assessAge } from "@/lib/dates/age"
import {
  clearImpossibleDay,
  dateOfBirthDays,
  DATE_OF_BIRTH_MISSING,
  dateOfBirthErrorToShow,
  dateOfBirthIsPartial,
  dateOfBirthMonths,
  dateOfBirthYears,
  parseDateOfBirthParts,
  partsFromIso,
  storedDateOfBirth,
} from "@/lib/dates/date-of-birth"
import { formatAge, formatDate } from "@/lib/dates/format"
import { MONTH_LABELS, parsePartialDate } from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"

function numberOrNull(value: string): number | null {
  return value === "" ? null : Number(value)
}

export function DateOfBirthField({
  id,
  label = "Date of birth",
  value,
  defaultValue,
  onChange,
  required,
  hint,
  error,
  invalid,
  disabled,
  name,
  hideLabel,
  clientFacing = false,
  onBlur,
  onPartialChange,
}: {
  id: string
  label?: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  required?: boolean
  hint?: string
  error?: string | null
  /** Red border only. The surrounding form already shows the message. */
  invalid?: boolean
  disabled?: boolean
  name?: string
  hideLabel?: boolean
  /** DT-5: client forms talk to the client. */
  clientFacing?: boolean
  onBlur?: (value: string) => void
  /** True while some, but not all, of year, month and day are picked. */
  onPartialChange?: (partial: boolean) => void
}) {
  const initial = value ?? defaultValue ?? ""
  const initialParts = partsFromIso(initial)
  const [year, setYear] = useState<number | null>(numberOrNull(initialParts.year))
  const [month, setMonth] = useState<number | null>(numberOrNull(initialParts.month))
  const [day, setDay] = useState<number | null>(numberOrNull(initialParts.day))
  const [touched, setTouched] = useState(false)
  const [seenValue, setSeenValue] = useState(initial)
  const rootRef = useRef<HTMLDivElement>(null)
  const today = todayDateString()

  if (value !== undefined && value !== seenValue) {
    setSeenValue(value)
    const next = partsFromIso(value)
    setYear(numberOrNull(next.year))
    setMonth(numberOrNull(next.month))
    setDay(numberOrNull(next.day))
  }

  const stored = storedDateOfBirth(year, month, day)
  const parsed = parseDateOfBirthParts({
    year: year == null ? "" : String(year),
    month: month == null ? "" : String(month),
    day: day == null ? "" : String(day),
  })
  const partial = dateOfBirthIsPartial(parsed)
  const fieldError = error ?? dateOfBirthErrorToShow(parsed, touched, Boolean(required))
  const ageText =
    parsed.status === "ok"
      ? formatAge(assessAge(parsePartialDate(parsed.value), parsePartialDate(today), "person"))
      : null
  const ageHint =
    parsed.status === "ok" && ageText
      ? clientFacing
        ? `${formatDate(parsed.value)} · you're ${ageText}`
        : `${formatDate(parsed.value)} · aged ${ageText}`
      : null

  function emit(nextYear: number | null, nextMonth: number | null, nextDay: number | null) {
    setYear(nextYear)
    setMonth(nextMonth)
    setDay(nextDay)
    const nextValue = storedDateOfBirth(nextYear, nextMonth, nextDay)
    setSeenValue(nextValue)
    onChange?.(nextValue)
  }

  function leaveField() {
    setTouched(true)
    if (storedDateOfBirth(year, month, day)) onBlur?.(storedDateOfBirth(year, month, day))
  }

  function onSelectBlur(event: FocusEvent<HTMLSelectElement>) {
    const next = event.relatedTarget
    if (next instanceof Node && rootRef.current?.contains(next)) return
    if (next == null) {
      requestAnimationFrame(() => {
        const active = document.activeElement
        if (active instanceof Node && rootRef.current?.contains(active)) return
        leaveField()
      })
      return
    }
    leaveField()
  }

  useEffect(() => {
    onPartialChange?.(partial)
  }, [onPartialChange, partial])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const monthSelect = root.querySelector("select[aria-label='Date of birth month']")
    const daySelect = root.querySelector("select[aria-label='Date of birth day']")
    const message = partial ? DATE_OF_BIRTH_MISSING : ""
    if (monthSelect instanceof HTMLSelectElement) {
      monthSelect.setCustomValidity(partial && month == null ? message : "")
    }
    if (daySelect instanceof HTMLSelectElement) {
      daySelect.setCustomValidity(partial && month != null ? message : "")
    }
  }, [month, partial])

  useEffect(() => {
    const form = rootRef.current?.closest("form")
    if (!form) return
    const onSubmit = () => {
      setTouched(true)
      const next = storedDateOfBirth(year, month, day)
      if (next) onBlur?.(next)
    }
    form.addEventListener("submit", onSubmit)
    return () => form.removeEventListener("submit", onSubmit)
  }, [day, month, onBlur, year])

  const showInvalid = Boolean(invalid || fieldError)
  const months = dateOfBirthMonths(year, today).map((value) => ({
    value,
    label: MONTH_LABELS[value - 1],
  }))
  const helpLine = ageHint ?? hint ?? null

  return (
    <div ref={rootRef} className="min-w-0 space-y-1.5">
      {hideLabel ? null : (
        <Label htmlFor={`${id}-year`}>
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
      {name && partial ? <input type="hidden" name="date_of_birth_partial" value="1" /> : null}
      <YearMonthDaySelects
        id={id}
        yearAriaLabel="Date of birth year"
        monthAriaLabel="Date of birth month"
        dayAriaLabel="Date of birth day"
        year={year}
        month={month}
        day={day}
        years={dateOfBirthYears(year, today)}
        months={months}
        days={dateOfBirthDays(year, month, today)}
        disabled={disabled}
        invalid={showInvalid}
        dayLabel="plain"
        onYearChange={(nextYear) => {
          if (nextYear == null) {
            emit(null, null, null)
            return
          }
          const nextMonth =
            month != null && dateOfBirthMonths(nextYear, today).includes(month) ? month : null
          emit(nextYear, nextMonth, clearImpossibleDay(nextYear, nextMonth, day, today))
        }}
        onMonthChange={(nextMonth) => {
          emit(year, nextMonth, clearImpossibleDay(year, nextMonth, day, today))
        }}
        onDayChange={(nextDay) => emit(year, month, nextDay)}
        onBlur={onSelectBlur}
      />
      {fieldError ? (
        <FieldError>{fieldError}</FieldError>
      ) : helpLine ? (
        <p className="text-xs text-muted-foreground">{helpLine}</p>
      ) : null}
    </div>
  )
}
