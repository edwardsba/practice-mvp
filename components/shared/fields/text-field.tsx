"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { Input } from "@/components/ui/input"

export function TextField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  placeholder,
  hint,
  error,
  invalid,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  client,
  action,
  type = "text",
  inputMode,
  pattern,
  autoComplete,
  autoFocus,
  readOnly,
  maxLength,
}: {
  id: string
  label: string
  /** Controlled value. Omit with `defaultValue` for server-action forms. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
  type?: "text" | "email" | "tel" | "url" | "search" | "password"
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  pattern?: string
  autoComplete?: string
  autoFocus?: boolean
  readOnly?: boolean
  maxLength?: number
}) {
  const showInvalid = Boolean(invalid || error)
  const controlled = value !== undefined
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
        <Input
          {...control}
          name={name}
          type={type}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : { defaultValue, onChange: onChange ? (event) => onChange(event.target.value) : undefined })}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          inputMode={inputMode}
          pattern={pattern}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          maxLength={maxLength}
          aria-label={hideLabel ? label : undefined}
          aria-invalid={showInvalid || undefined}
        />
      )}
    </Field>
  )
}
