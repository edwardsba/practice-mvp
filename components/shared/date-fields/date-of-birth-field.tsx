"use client"

import { useEffect, useRef, useState, type ClipboardEvent, type FocusEvent, type KeyboardEvent } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { assessAge } from "@/lib/dates/age"
import {
  dateOfBirthErrorToShow,
  parseDateOfBirthParts,
  parsePastedDateOfBirth,
  partsFromIso,
  type DateOfBirthParts,
} from "@/lib/dates/date-of-birth"
import { formatAge, formatDate } from "@/lib/dates/format"
import { parsePartialDate } from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

function digitsOnly(value: string, max: number): string {
  return value.replace(/\D/g, "").slice(0, max)
}

export function DateOfBirthField({
  id,
  label = "Date of birth",
  value,
  defaultValue,
  onChange,
  required,
  optional,
  hint,
  error,
  invalid,
  disabled,
  name,
  hideLabel,
  clientFacing = false,
  onBlur,
}: {
  id: string
  label?: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  required?: boolean
  optional?: boolean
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
}) {
  const initial = value ?? defaultValue ?? ""
  const [parts, setParts] = useState<DateOfBirthParts>(() => partsFromIso(initial))
  const [touched, setTouched] = useState(false)
  const dayRef = useRef<HTMLInputElement>(null)
  const monthRef = useRef<HTMLInputElement>(null)
  const yearRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [seenValue, setSeenValue] = useState(initial)

  if (value !== undefined && value !== seenValue) {
    setSeenValue(value)
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) || value === "") {
      const current = parseDateOfBirthParts(parts)
      const editing = current.status === "partial" || current.status === "invalid" || current.status === "future"
      if (!editing || value !== "") {
        setParts(partsFromIso(value))
      }
    }
  }

  const parsed = parseDateOfBirthParts(parts)
  const stored = parsed.status === "ok" ? parsed.value : ""
  const fieldError = error ?? dateOfBirthErrorToShow(parsed, touched)
  const shownLabel = optional ? `${label} (optional)` : label
  void clientFacing
  const ageHint =
    parsed.status === "ok"
        ? `${formatDate(parsed.value)} · aged ${formatAge(
          assessAge(parsePartialDate(parsed.value), parsePartialDate(todayDateString()), "person")
        )}`
      : null

  function emit(next: DateOfBirthParts) {
    setParts(next)
    const nextParsed = parseDateOfBirthParts(next)
    const nextValue = nextParsed.status === "ok" ? nextParsed.value : ""
    setSeenValue(nextValue)
    onChange?.(nextValue)
  }

  function applyPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = parsePastedDateOfBirth(event.clipboardData.getData("text"))
    if (!pasted) return
    event.preventDefault()
    emit(pasted)
    yearRef.current?.focus()
  }

  function onBoxChange(key: keyof DateOfBirthParts, raw: string, max: number, nextRef?: typeof dayRef) {
    const nextValue = digitsOnly(raw, max)
    const next = { ...parts, [key]: nextValue }
    emit(next)
    if (nextValue.length === max) nextRef?.current?.focus()
  }

  function storedFromInputs(): string {
    const next = parseDateOfBirthParts({
      day: dayRef.current?.value ?? "",
      month: monthRef.current?.value ?? "",
      year: yearRef.current?.value ?? "",
    })
    return next.status === "ok" ? next.value : ""
  }

  function leaveField() {
    setTouched(true)
    onBlur?.(storedFromInputs())
  }

  function onBoxBlur(event: FocusEvent<HTMLInputElement>) {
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
    const form = rootRef.current?.closest("form")
    if (!form) return
    const onSubmit = () => {
      setTouched(true)
      onBlur?.(storedFromInputs())
    }
    form.addEventListener("submit", onSubmit)
    return () => form.removeEventListener("submit", onSubmit)
  }, [onBlur])

  function onBoxKeyDown(
    key: keyof DateOfBirthParts,
    event: KeyboardEvent<HTMLInputElement>,
    previous?: typeof dayRef
  ) {
    if (event.key === "Backspace" && parts[key] === "") {
      previous?.current?.focus()
    }
  }

  const showInvalid = Boolean(invalid || fieldError)

  return (
    <div ref={rootRef} className="min-w-0 space-y-1.5">
      {hideLabel ? null : <Label htmlFor={`${id}-day`}>{shownLabel}</Label>}
      {name ? <input type="hidden" name={name} value={stored} /> : null}
      <div className="flex min-w-0 gap-2">
        <div className="min-w-0 flex-1">
          <Input
            ref={dayRef}
            id={`${id}-day`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="DD"
            disabled={disabled}
            required={required}
            value={parts.day}
            aria-label={`${shownLabel} day`}
            aria-invalid={showInvalid || undefined}
            className={cn("min-h-11 px-2 text-center", showInvalid && "border-destructive")}
            onPaste={applyPaste}
            onChange={(event) => onBoxChange("day", event.target.value, 2, monthRef)}
            onKeyDown={(event) => onBoxKeyDown("day", event)}
            onBlur={onBoxBlur}
          />
          <p className="mt-1 text-center text-xs text-muted-foreground">Day</p>
        </div>
        <div className="min-w-0 flex-1">
          <Input
            ref={monthRef}
            id={`${id}-month`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="MM"
            disabled={disabled}
            value={parts.month}
            aria-label={`${shownLabel} month`}
            aria-invalid={showInvalid || undefined}
            className={cn("min-h-11 px-2 text-center", showInvalid && "border-destructive")}
            onPaste={applyPaste}
            onChange={(event) => onBoxChange("month", event.target.value, 2, yearRef)}
            onKeyDown={(event) => onBoxKeyDown("month", event, dayRef)}
            onBlur={onBoxBlur}
          />
          <p className="mt-1 text-center text-xs text-muted-foreground">Month</p>
        </div>
        <div className="min-w-0 flex-[1.4]">
          <Input
            ref={yearRef}
            id={`${id}-year`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="YYYY"
            disabled={disabled}
            value={parts.year}
            aria-label={`${shownLabel} year`}
            aria-invalid={showInvalid || undefined}
            className={cn("min-h-11 px-2 text-center", showInvalid && "border-destructive")}
            onPaste={applyPaste}
            onChange={(event) => onBoxChange("year", event.target.value, 4)}
            onKeyDown={(event) => onBoxKeyDown("year", event, monthRef)}
            onBlur={onBoxBlur}
          />
          <p className="mt-1 text-center text-xs text-muted-foreground">Year</p>
        </div>
      </div>
      {ageHint ? <p className="text-xs text-muted-foreground">{ageHint}</p> : null}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {fieldError ? (
        <p className="text-sm text-destructive" role="alert">
          {fieldError}
        </p>
      ) : null}
    </div>
  )
}
