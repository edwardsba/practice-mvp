"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Input } from "@/components/ui/input"
import { numberFieldInputMode } from "@/lib/ui/number-field-input-mode"
import { cn } from "@/lib/utils"

/**
 * Shared number field. Uses a decimal keypad when `step` allows decimals
 * (Fee / Tax on iPhone — FD.2.1). `className` is on the Field wrapper for flex-1.
 */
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
  showRequiredMark,
  disabled,
  readOnly,
  hideLabel,
  name,
  client,
  min,
  max,
  step,
  className,
  inputClassName,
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
  showRequiredMark?: boolean
  disabled?: boolean
  readOnly?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  min?: number | string
  max?: number | string
  step?: number | string
  className?: string
  inputClassName?: string
}) {
  const controlled = value !== undefined
  const inputMode = numberFieldInputMode(step)
  return (
    <Field
      id={id}
      label={label}
      required={required}
      showRequiredMark={showRequiredMark}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      client={client}
      className={className}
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
          readOnly={readOnly}
          required={required}
          min={min}
          max={max}
          step={step}
          className={cn(mobileControlClassName, "w-full", inputClassName)}
        />
      )}
    </Field>
  )
}
