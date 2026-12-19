"use client"

import { Label } from "@/components/ui/label"
import { formatTimeForInput, timeOptionsForValue } from "@/lib/dates/time"
import { cn } from "@/lib/utils"

export const timeSelectClassName =
  "flex min-h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm dark:bg-input/30"

export function TimeField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  intervalMinutes,
  required,
  optional,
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
  optional?: boolean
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
  const shownLabel = optional ? `${label} (optional)` : label
  return (
    <div className="min-w-0 space-y-1.5">
      {hideLabel ? null : <Label htmlFor={id}>{shownLabel}</Label>}
      <select
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        value={value !== undefined ? formatTimeForInput(value) : undefined}
        defaultValue={value === undefined ? formatTimeForInput(defaultValue ?? "") : undefined}
        aria-label={hideLabel ? shownLabel : undefined}
        aria-invalid={error ? true : undefined}
        className={cn(timeSelectClassName, error && "border-destructive")}
        onChange={(event) => onChange?.(event.target.value)}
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
      </select>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
