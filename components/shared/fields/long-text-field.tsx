"use client"

import { forwardRef, type ForwardedRef, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export const LongTextField = forwardRef(function LongTextField(
  {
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
    readOnly,
    hideLabel,
    name,
    client,
    rows,
    autoFocus,
    className,
    textareaClassName,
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
    showRequiredMark?: boolean
    disabled?: boolean
    readOnly?: boolean
    hideLabel?: boolean
    name?: string
    client?: ReactNode
    rows?: number
    autoFocus?: boolean
    /** Wrapper classes (e.g. flex-1). */
    className?: string
    textareaClassName?: string
  },
  ref: ForwardedRef<HTMLTextAreaElement>
) {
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
        <Textarea
          ref={ref}
          {...control}
          name={name}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : { defaultValue, onChange: onChange ? (event) => onChange(event.target.value) : undefined })}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          rows={rows}
          autoFocus={autoFocus}
          className={cn(
            mobileControlClassName,
            "min-h-28 w-full",
            showInvalid && "border-destructive focus-visible:ring-destructive/40",
            textareaClassName
          )}
        />
      )}
    </Field>
  )
})
