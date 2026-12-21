"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export function LongTextField({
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
  rows,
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
  rows?: number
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
        <Textarea
          {...control}
          name={name}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            mobileControlClassName,
            "min-h-28",
            showInvalid && "border-destructive focus-visible:ring-destructive/40"
          )}
        />
      )}
    </Field>
  )
}
