"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { RadioOptionList, type RadioOption } from "@/components/shared/fields/radio-option-list"

/**
 * Choice rows (FD-4). Always full-width radio rows.
 * The screen chooses this kind; it does not become a dropdown by counting options.
 * For a dropdown use SelectField. For tap buttons use ChoiceButtons.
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
  disabled,
  hideLabel,
  name,
  client,
  onActivate,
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
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  onActivate?: (value: string) => void
}) {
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
        <RadioOptionList
          options={options}
          value={value || undefined}
          onValueChange={onChange}
          onOptionActivate={onActivate}
          name={name ?? id}
          aria-labelledby={hideLabel ? `${id}-label` : undefined}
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
