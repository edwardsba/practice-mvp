"use client"

import { AnswerRow, AnswerWords } from "@/components/shared/fields/answer-row"
import { RadioGroup } from "@/components/ui/radio-group"

export type RadioOption = {
  label: string
  value: string
  disabled?: boolean
  /** A grey line under the words. */
  hint?: string
}

/**
 * Shared vertical radio list (FD-4).
 * Full-width bordered rows, round radio + label, selected-row highlight.
 * Re-tapping the selected row can clear it when `clearable` is set.
 */
export function RadioOptionList({
  id,
  options,
  value,
  onValueChange,
  onOptionActivate,
  name,
  labelledBy,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  required,
  disabled,
  invalid,
  clearable,
}: {
  id?: string
  options: RadioOption[]
  value?: string
  onValueChange: (value: string) => void
  /** Called when the practitioner taps any option row (including re-tap). */
  onOptionActivate?: (value: string) => void
  name?: string
  labelledBy?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  required?: boolean
  disabled?: boolean
  invalid?: boolean
  /** Optional fields: tapping the selected row again clears it. */
  clearable?: boolean
}) {
  const selected = value ?? ""
  const labelId = ariaLabelledBy ?? labelledBy

  function choose(next: string) {
    if (disabled) return
    if (clearable && selected === next) {
      onValueChange("")
      onOptionActivate?.(next)
      return
    }
    onValueChange(next)
    onOptionActivate?.(next)
  }

  return (
    <RadioGroup
      id={id}
      value={selected}
      onValueChange={(next) => {
        if (disabled) return
        onValueChange(next)
      }}
      name={name}
      aria-labelledby={labelId}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid || undefined}
      required={required}
      disabled={disabled}
      className="gap-2"
      onKeyDown={(event) => {
        if (!clearable || disabled || !selected) return
        if (event.key === "Backspace" || event.key === "Delete" || event.key === "Escape") {
          event.preventDefault()
          onValueChange("")
        }
      }}
    >
      {options.map((option) => {
        const optionId = id ? `${id}-${option.value || "empty"}` : undefined
        const isSelected = selected === option.value
        return (
          <AnswerRow
            key={option.value || option.label}
            htmlFor={optionId}
            selected={isSelected}
            error={invalid}
            disabled={option.disabled}
            control={{ kind: "radio", id: optionId, value: option.value, disabled: option.disabled }}
            onClickCapture={(event) => {
              // Inside a form, Radix clicks its hidden radio when the value changes.
              // That click bubbles here after the row is selected, and would clear it.
              if (event.target instanceof HTMLInputElement) return
              if (disabled || option.disabled) return
              if (clearable && isSelected) {
                event.preventDefault()
                event.stopPropagation()
                choose(option.value)
              } else {
                onOptionActivate?.(option.value)
              }
            }}
          >
            <AnswerWords {...option} />
          </AnswerRow>
        )
      })}
    </RadioGroup>
  )
}
