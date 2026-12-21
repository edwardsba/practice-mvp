"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function NumberField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  required,
  disabled,
  hideLabel,
  name,
  client,
  min,
  max,
  step,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  min?: number | string
  max?: number | string
  step?: number | string
}) {
  return (
    <Field
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      client={client}
    >
      {(control) => (
        <Input
          {...control}
          name={name}
          type="number"
          inputMode="numeric"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          min={min}
          max={max}
          step={step}
          onChange={(event) => onChange(event.target.value)}
          className={cn(mobileControlClassName, error && "border-destructive")}
        />
      )}
    </Field>
  )
}
