"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import {
  RadioOptionList,
  type RadioLook,
  type RadioOption,
} from "@/components/shared/fields/radio-option-list"

/**
 * Single choice radios. Two looks (FD.2.1):
 * - `row` — bordered full-width rows (assessment, FD-4)
 * - `plain` — plain radio + label (Plan management, treatment model, Move person, …)
 *
 * Empty-string values are real selections (report "None").
 */
export function SingleChoiceField({
  id,
  label,
  value,
  onChange,
  options,
  hint,
  error,
  invalid,
  required,
  showRequiredMark,
  disabled,
  hideLabel,
  name,
  client,
  onActivate,
  look = "row",
  layout = "stack",
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: RadioOption[]
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  showRequiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  onActivate?: (value: string) => void
  look?: RadioLook
  layout?: "stack" | "inline"
}) {
  const labelId = `${id}-label`
  return (
    <Field
      id={id}
      label={label}
      required={required}
      showRequiredMark={showRequiredMark}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={hideLabel}
      client={client}
    >
      {(control) => (
        <RadioOptionList
          options={options}
          value={value}
          onValueChange={onChange}
          onOptionActivate={onActivate}
          name={name ?? id}
          look={look}
          layout={layout}
          aria-labelledby={hideLabel ? undefined : labelId}
          aria-label={hideLabel ? label : undefined}
          aria-describedby={control["aria-describedby"]}
          aria-invalid={control["aria-invalid"]}
          required={required}
          disabled={disabled}
          invalid={Boolean(invalid || error)}
        />
      )}
    </Field>
  )
}
