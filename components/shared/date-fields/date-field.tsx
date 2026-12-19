"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export function DateField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  required,
  optional,
  min,
  max,
  hint,
  error,
  invalid,
  disabled,
  name,
  hideLabel,
  onBlur,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  required?: boolean
  optional?: boolean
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
}) {
  const shownLabel = optional ? `${label} (optional)` : label
  const showInvalid = Boolean(invalid || error)
  return (
    <div className="min-w-0 space-y-1.5">
      {hideLabel ? null : <Label htmlFor={id}>{shownLabel}</Label>}
      <Input
        id={id}
        name={name}
        type="date"
        required={required}
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        aria-label={hideLabel ? shownLabel : undefined}
        aria-invalid={showInvalid || undefined}
        onChange={(event) => onChange?.(event.target.value)}
        onBlur={(event) => onBlur?.(event.target.value)}
        className={cn("min-h-11", showInvalid && "border-destructive")}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
