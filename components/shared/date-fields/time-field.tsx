"use client"

import { FieldError } from "@/components/shared/messages"
import { Dropdown } from "@/components/shared/fields/dropdown"
import { Label } from "@/components/ui/label"
import { formatTimeForInput, timeOptionsForValue } from "@/lib/dates/time"
import { requiredStarLook } from "@/lib/ui/message-look"

export function TimeField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  intervalMinutes,
  required,
  hint,
  error,
  disabled,
  name,
  hideLabel,
  emptyLabel = "Select a time",
  span = "appointments",
  allowEmpty = false,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  intervalMinutes: number
  required?: boolean
  hint?: string
  error?: string | null
  disabled?: boolean
  name?: string
  hideLabel?: boolean
  emptyLabel?: string
  span?: "appointments" | "day"
  allowEmpty?: boolean
}) {
  const current = formatTimeForInput(value ?? defaultValue ?? "")
  const options = timeOptionsForValue(intervalMinutes, current, span)
  return (
    <div className="min-w-0 space-y-1.5">
      {hideLabel ? null : (
        <Label htmlFor={id}>
          {label}
          {required ? (
            <span className={requiredStarLook} aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </Label>
      )}
      <Dropdown
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        value={value !== undefined ? formatTimeForInput(value) : undefined}
        defaultValue={value === undefined ? formatTimeForInput(defaultValue ?? "") : undefined}
        ariaLabel={hideLabel ? label : undefined}
        invalid={Boolean(error)}
        onChange={onChange}
      >
        {allowEmpty || !required ? (
          <option value="">{emptyLabel}</option>
        ) : (
          <option value="" disabled>
            {emptyLabel}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Dropdown>
      {error ? (
        <FieldError>{error}</FieldError>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
