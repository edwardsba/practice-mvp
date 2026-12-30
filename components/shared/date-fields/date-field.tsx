"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { CalendarDays } from "lucide-react"

import { DatePicker, pickerListId } from "@/components/shared/date-fields/date-picker"
import { FieldError } from "@/components/shared/messages"
import { Label } from "@/components/ui/label"
import { formatDateWithWeekday } from "@/lib/dates/format"
import {
  fieldBoxLook,
  fieldDateEmptyLook,
  fieldDateIconLook,
  fieldDateLook,
  fieldDateValueLook,
} from "@/lib/ui/field-look"
import { requiredStarLook } from "@/lib/ui/message-look"
import { tellForm } from "@/lib/ui/tell-form"
import { choose } from "@/lib/ui/message-words"
import { cn } from "@/lib/utils"

/** Only one picker is ever open. Opening one closes the other. */
let closeOpenPicker: (() => void) | null = null

/** One focus per refused save: the first empty required date gets it. */
let focusTaken = false

export const DATE_EMPTY_WORDS = "Select a date"

/**
 * DT-8: the app's own date picker. The box shows "Mon, 15 Feb 2027" and is
 * picked, never typed. The value goes with the form under `name` as
 * `yyyy-MM-dd`. A required empty date, or a range error, refuses the form's
 * submit (before SaveForm or a form action sees it) with the shared FieldError,
 * and puts focus on the box.
 */
export function DateField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  required,
  min,
  max,
  hint,
  error,
  invalid,
  disabled,
  name,
  hideLabel,
  onBlur,
  rangeStart,
  refuseSave,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  required?: boolean
  min?: string
  max?: string
  hint?: string
  error?: string | null
  /** Red border only. The surrounding form already shows the message. */
  invalid?: boolean
  disabled?: boolean
  name?: string
  /** Assessment questions already show the question text above the control. */
  hideLabel?: boolean
  onBlur?: (value: string) => void
  /** The end of a range: days before the start can't be picked, and it opens on the start's month. */
  rangeStart?: string
  /** A message that refuses the save while it stands (the range rule). */
  refuseSave?: string | null
}) {
  const controlled = value !== undefined
  const [own, setOwn] = useState(defaultValue ?? "")
  const current = (controlled ? value : own) ?? ""
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const open = anchor !== null
  const [missing, setMissing] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const labelRef = useRef<HTMLLabelElement>(null)
  const openRef = useRef(false)
  const valueRef = useRef(current)
  const pickerId = useId()
  const labelId = `${id}-label`
  const valueId = `${id}-value`
  const messageId = `${id}-message`

  const rulesRef = useRef({ required, refuseSave, disabled })
  useLayoutEffect(() => {
    openRef.current = open
    valueRef.current = current
    rulesRef.current = { required, refuseSave, disabled }
  })

  useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return
    function refuse(event: Event) {
      const rules = rulesRef.current
      if (rules.disabled) return
      const empty = Boolean(rules.required) && !valueRef.current
      if (!empty && !rules.refuseSave) return
      event.preventDefault()
      event.stopPropagation()
      if (empty) setMissing(true)
      if (focusTaken) return
      focusTaken = true
      queueMicrotask(() => {
        focusTaken = false
      })
      boxRef.current?.focus()
    }
    form.addEventListener("submit", refuse)
    return () => form.removeEventListener("submit", refuse)
  }, [])

  useEffect(() => {
    if (!open) return
    closeOpenPicker?.()
    const close = () => setAnchor(null)
    closeOpenPicker = close
    return () => {
      if (closeOpenPicker === close) closeOpenPicker = null
    }
  }, [open])

  const effectiveMin = rangeStart && (!min || rangeStart > min) ? rangeStart : min
  const shownError = error ?? (missing && !current ? choose("a date") : null)
  const showInvalid = Boolean(invalid || shownError)
  const words = formatDateWithWeekday(current)

  function closePicker() {
    openRef.current = false
    setAnchor(null)
    boxRef.current?.focus({ preventScroll: true })
  }

  function pick(next: string) {
    if (!controlled) setOwn(next)
    valueRef.current = next
    if (next) setMissing(false)
    onChange?.(next)
    tellForm(inputRef.current)
    closePicker()
  }

  function openPicker() {
    if (disabled || !boxRef.current) return
    openRef.current = true
    setAnchor(boxRef.current)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault()
      openPicker()
    }
  }

  return (
    <div className="min-w-0 scroll-mt-2 space-y-1.5" data-date-field="">
      {hideLabel ? (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      ) : (
        <Label ref={labelRef} id={labelId} htmlFor={id} onClick={() => boxRef.current?.focus()}>
          {label}
          {required ? (
            <span className={requiredStarLook} aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </Label>
      )}
      <div
        ref={boxRef}
        id={id}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? pickerListId(pickerId) : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={shownError || hint ? messageId : undefined}
        aria-invalid={showInvalid || undefined}
        aria-required={required || undefined}
        aria-disabled={disabled || undefined}
        data-date-box=""
        className={cn(fieldBoxLook({ error: showInvalid }), fieldDateLook)}
        onClick={openPicker}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!openRef.current) onBlur?.(valueRef.current)
        }}
      >
        <span id={valueId} className={words ? fieldDateValueLook : fieldDateEmptyLook}>
          {words || DATE_EMPTY_WORDS}
        </span>
        <CalendarDays aria-hidden className={fieldDateIconLook} />
      </div>
      <input ref={inputRef} type="hidden" name={name} value={current} disabled={disabled} data-date-value="" />
      {shownError ? (
        <FieldError id={messageId}>{shownError}</FieldError>
      ) : hint ? (
        <p id={messageId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {anchor ? (
        <DatePicker
          id={pickerId}
          anchor={anchor}
          labelledBy={labelId}
          shownLabel={labelRef}
          value={current}
          min={effectiveMin}
          max={max}
          openOn={rangeStart}
          canClear={!required}
          onPick={pick}
          onClose={closePicker}
        />
      ) : null}
    </div>
  )
}
