"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { type RadioOption } from "@/components/shared/fields/radio-option-list"
import { TickBox } from "@/components/shared/fields/tick-box"
import { cn } from "@/lib/utils"

/**
 * FD-6: multiple choice as full-width bordered rows with square ticks.
 */
export function MultiChoiceField({
  id,
  label,
  values,
  onChange,
  options,
  hint,
  error,
  invalid,
  required,
  requiredMark,
  disabled,
  hideLabel,
  client,
  action,
  toggleValue,
  minSelected,
}: {
  id: string
  label: string
  values: string[]
  onChange: (next: string[]) => void
  options: RadioOption[]
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  client?: ReactNode
  action?: ReactNode
  toggleValue?: (current: string[], optionValue: string) => string[]
  /** Keep at least this many ticks selected (send-assessment). */
  minSelected?: number
}) {
  const showInvalid = Boolean(invalid || error)
  function nextValues(optionValue: string): string[] {
    if (toggleValue) return toggleValue(values, optionValue)
    if (values.includes(optionValue)) {
      if (minSelected != null && values.length <= minSelected) return values
      return values.filter((item) => item !== optionValue)
    }
    return [...values, optionValue]
  }

  return (
    <Field
      id={id}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={hideLabel}
      client={client}
      action={action}
    >
      {(control) => (
        <div
          role="group"
          aria-labelledby={`${id}-label`}
          aria-describedby={control["aria-describedby"]}
          className="flex flex-col gap-2"
        >
          {options.map((option) => {
            const optionId = `${id}-${option.value || "empty"}`
            const checked = values.includes(option.value)
            return (
              <label
                key={option.value || option.label}
                htmlFor={optionId}
                className={cn(
                  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors",
                  checked ? "border-primary bg-primary/5" : "border-input hover:bg-muted/60",
                  showInvalid && "border-destructive"
                )}
              >
                <TickBox
                  id={optionId}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(nextValues(option.value))}
                  className="mt-0.5"
                />
                <span className="text-base leading-snug lg:text-sm">{option.label}</span>
              </label>
            )
          })}
        </div>
      )}
    </Field>
  )
}
