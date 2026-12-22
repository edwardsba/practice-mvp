"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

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
  disabled,
  hideLabel,
  name,
  client,
  type = "text",
  inputMode,
  pattern,
  autoComplete,
  readOnly,
  className,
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
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  type?: "text" | "email" | "tel" | "url" | "search" | "password"
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  pattern?: string
  autoComplete?: string
  readOnly?: boolean
  className?: string
}) {
  const showInvalid = Boolean(invalid || error)
  const controlled = value !== undefined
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
          className={cn(mobileControlClassName, showInvalid && "border-destructive", className)}
        />
      )}
    </Field>
  )
}
