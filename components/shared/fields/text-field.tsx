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
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  type?: "text" | "email" | "tel" | "url" | "search"
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  pattern?: string
  autoComplete?: string
}) {
  const showInvalid = Boolean(invalid || error)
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
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          inputMode={inputMode}
          pattern={pattern}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          className={cn(mobileControlClassName, showInvalid && "border-destructive")}
        />
      )}
    </Field>
  )
}
