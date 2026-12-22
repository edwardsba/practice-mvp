"use client"

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

export type RadioOption = {
  label: string
  value: string
  disabled?: boolean
}

export type RadioLook = "plain" | "row"

/**
 * Shared radio list.
 * - `row` (FD-4): full-width bordered rows, selected-row highlight.
 * - `plain`: plain radio + label (main's Label+RadioGroupItem / native radios).
 * onOptionActivate fires on every row click, including re-tapping the
 * already-selected option (Radix onValueChange does not).
 *
 * Empty-string option values are supported (e.g. "None" selected when nothing chosen).
 */
export function RadioOptionList({
  options,
  value,
  onValueChange,
  onOptionActivate,
  name,
  look = "row",
  layout = "stack",
  "aria-labelledby": ariaLabelledBy,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  required,
  disabled,
  invalid,
}: {
  options: RadioOption[]
  /** Selected value; empty string is a real selection (e.g. "None"). */
  value?: string
  onValueChange: (value: string) => void
  /** Called when the practitioner taps any option row (including re-tap). */
  onOptionActivate?: (value: string) => void
  name?: string
  look?: RadioLook
  /** `inline` = side by side (funding Type). Default stacks. */
  layout?: "stack" | "inline"
  "aria-labelledby"?: string
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  required?: boolean
  disabled?: boolean
  invalid?: boolean
}) {
  const plain = look === "plain"
  // Radix RadioGroup treats "" as uncontrolled; map empty to a sentinel for the group,
  // and map option empty values the same way so "None" can show as selected.
  const EMPTY = "__empty__"
  const groupValue = value === "" ? EMPTY : value
  const mappedOptions = options.map((option) =>
    option.value === "" ? { ...option, value: EMPTY, _empty: true as const } : { ...option, _empty: false as const }
  )

  function emit(next: string) {
    onValueChange(next === EMPTY ? "" : next)
  }

  return (
    <RadioGroup
      value={groupValue}
      onValueChange={emit}
      name={name}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid || undefined}
      required={required}
      disabled={disabled}
      className={cn(layout === "inline" ? "flex flex-wrap gap-4" : "gap-2")}
    >
      {mappedOptions.map((option) => {
        const realValue = option._empty ? "" : option.value
        const selected = value === realValue
        if (plain) {
          return (
            <label
              key={option.value}
              className={cn(
                "flex min-h-10 cursor-pointer items-center gap-2 text-sm",
                option.disabled && "cursor-not-allowed opacity-50",
                layout === "inline" && "min-w-0"
              )}
              onClick={() => {
                if (disabled || option.disabled) return
                onOptionActivate?.(realValue)
              }}
            >
              <RadioGroupItem
                value={option.value}
                disabled={option.disabled}
                className="border-muted-foreground"
              />
              <span>{option.label}</span>
            </label>
          )
        }
        return (
          <label
            key={option.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors",
              option.disabled && "cursor-not-allowed opacity-50",
              selected ? "border-primary bg-primary/5" : "border-input hover:bg-muted/60",
              invalid && "border-destructive"
            )}
            onClick={() => {
              if (disabled || option.disabled) return
              onOptionActivate?.(realValue)
            }}
          >
            <RadioGroupItem
              value={option.value}
              disabled={option.disabled}
              className="mt-0.5 border-muted-foreground"
            />
            <span className="text-sm leading-snug">{option.label}</span>
          </label>
        )
      })}
    </RadioGroup>
  )
}
