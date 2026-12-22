"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { type RadioOption } from "@/components/shared/fields/radio-option-list"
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
  disabled,
  hideLabel,
  client,
  toggleValue,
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
  disabled?: boolean
  hideLabel?: boolean
  client?: ReactNode
  /** Optional exclusive-toggle helper (assessments). Defaults to plain toggle. */
  toggleValue?: (current: string[], optionValue: string) => string[]
}) {
  const showInvalid = Boolean(invalid || error)
  function nextValues(optionValue: string): string[] {
    if (toggleValue) return toggleValue(values, optionValue)
    return values.includes(optionValue)
      ? values.filter((item) => item !== optionValue)
      : [...values, optionValue]
  }

  return (
    <Field
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={hideLabel}
      client={client}
    >
      {(control) => (
        <div
          role="group"
          aria-labelledby={hideLabel ? undefined : `${id}-label`}
          aria-label={hideLabel ? label : undefined}
          aria-describedby={control["aria-describedby"]}
          className="flex flex-col gap-2"
        >
          {options.map((option) => {
            const optionId = `${id}-${option.value}`
            const checked = values.includes(option.value)
            return (
              <label
                key={option.value}
                htmlFor={optionId}
                className={cn(
                  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors",
                  checked ? "border-primary bg-primary/5" : "border-input hover:bg-muted/60",
                  showInvalid && "border-destructive"
                )}
              >
                <input
                  id={optionId}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(nextValues(option.value))}
                  className="mt-0.5 size-4 shrink-0 rounded border border-muted-foreground"
                />
                <span className="text-sm leading-snug">{option.label}</span>
              </label>
            )
          })}
        </div>
      )}
    </Field>
  )
}
