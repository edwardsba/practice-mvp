"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * Shared text field. `className` applies to the wrapper so `flex-1` keeps the
 * box full width beside a button (FD.2.1). Pass `inputClassName` for the input.
 */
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
  showRequiredMark,
  disabled,
  hideLabel,
  name,
  client,
  type = "text",
  inputMode,
  pattern,
  autoComplete,
  autoFocus,
  readOnly,
  maxLength,
  className,
  inputClassName,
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
  showRequiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  type?: "text" | "email" | "tel" | "url" | "search" | "password"
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  pattern?: string
  autoComplete?: string
  autoFocus?: boolean
  readOnly?: boolean
  maxLength?: number
  /** Wrapper classes (e.g. flex-1 min-w-0). */
  className?: string
  inputClassName?: string
}) {
  const showInvalid = Boolean(invalid || error)
  const controlled = value !== undefined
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
      className={className}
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
          className={cn(
            mobileControlClassName,
            "w-full",
            showInvalid && "border-destructive",
            inputClassName
          )}
        />
      )}
    </Field>
  )
}
