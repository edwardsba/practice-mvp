"use client"

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

export type RadioOption = {
  label: string
  value: string
  disabled?: boolean
}

/**
 * Shared vertical radio list (FD-4).
 * Full-width bordered rows, round radio + label, selected-row highlight.
 * onOptionActivate fires on every row click, including re-tapping the
 * already-selected option (Radix onValueChange does not).
 */
export function RadioOptionList({
  options,
  value,
  onValueChange,
  onOptionActivate,
  name,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  required,
  disabled,
  invalid,
}: {
  options: RadioOption[]
  value?: string
  onValueChange: (value: string) => void
  /** Called when the practitioner taps any option row (including re-tap). */
  onOptionActivate?: (value: string) => void
  name?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  required?: boolean
  disabled?: boolean
  invalid?: boolean
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onValueChange}
      name={name}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid || undefined}
      required={required}
      disabled={disabled}
      className="gap-2"
    >
      {options.map((option) => (
        <label
          key={option.value || "__empty"}
          className={cn(
            "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors",
            option.disabled && "cursor-not-allowed opacity-50",
            value === option.value
              ? "border-primary bg-primary/5"
              : "border-input hover:bg-muted/60",
            invalid && "border-destructive"
          )}
          onClick={() => {
            if (disabled || option.disabled) return
            onOptionActivate?.(option.value)
          }}
        >
          <RadioGroupItem
            value={option.value}
            disabled={option.disabled}
            className="mt-0.5 border-muted-foreground"
          />
          <span className="text-sm leading-snug">{option.label}</span>
        </label>
      ))}
    </RadioGroup>
  )
}
