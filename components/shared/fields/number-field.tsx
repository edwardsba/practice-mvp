"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { Input } from "@/components/ui/input"
import { stepAllowsDecimals } from "@/lib/ui/field-choice"

export function NumberField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  placeholder,
  hint,
  error,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  client,
  action,
  min,
  max,
  step,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
  min?: number | string
  max?: number | string
  step?: number | string
}) {
  const controlled = value !== undefined
  const inputMode = stepAllowsDecimals(step) ? "decimal" : "numeric"
  return (
    <Field
      id={id}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      client={client}
      action={action}
    >
      {(control) => (
        <Input
          {...control}
          name={name}
          type="number"
          inputMode={inputMode}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : { defaultValue, onChange: onChange ? (event) => onChange(event.target.value) : undefined })}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          min={min}
          max={max}
          step={step}
          aria-invalid={error ? true : undefined}
        />
      )}
    </Field>
  )
}
