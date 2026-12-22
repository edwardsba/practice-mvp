"use client"

import { forwardRef, type ForwardedRef, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export const LongTextField = forwardRef(function LongTextField({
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
  rows,
  className,
}: {
  id: string
  label: string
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
  rows?: number
  className?: string
},
ref: ForwardedRef<HTMLTextAreaElement>) {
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
        <Textarea
          ref={ref}
          {...control}
          name={name}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : { defaultValue, onChange: onChange ? (event) => onChange(event.target.value) : undefined })}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          rows={rows}
          className={cn(
            mobileControlClassName,
            "min-h-28",
            showInvalid && "border-destructive focus-visible:ring-destructive/40",
            className
          )}
        />
      )}
    </Field>
  )
})
