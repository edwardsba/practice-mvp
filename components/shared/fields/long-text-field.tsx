"use client"

import { forwardRef, type ForwardedRef, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { mobileControlClassName } from "@/components/shared/fields/select-class"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

/** Session notes only. Inline has no border; expanded keeps one. */
export type LongTextFullHeight = "inline" | "expanded"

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
  requiredMark,
  disabled,
  readOnly,
  autoFocus,
  hideLabel,
  name,
  client,
  action,
  rows,
  maxLength,
  fullHeight,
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
  requiredMark?: boolean
  disabled?: boolean
  readOnly?: boolean
  autoFocus?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
  rows?: number
  maxLength?: number
  /** Session notes editor only. */
  fullHeight?: LongTextFullHeight
},
ref: ForwardedRef<HTMLTextAreaElement>) {
  const showInvalid = Boolean(invalid || error)
  const controlled = value !== undefined
  const frameClassName =
    fullHeight === "inline"
      ? "h-full"
      : fullHeight === "expanded"
        ? "flex min-h-0 flex-1 flex-col"
        : undefined
  const controlClassName =
    fullHeight === "inline"
      ? "h-full min-h-[280px] resize-none border-0 p-0 shadow-none focus-visible:ring-0"
      : fullHeight === "expanded"
        ? "min-h-0 flex-1 resize-none text-base"
        : undefined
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
      className={frameClassName}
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
          autoFocus={autoFocus}
          required={required}
          rows={rows}
          maxLength={maxLength}
          className={cn(
            mobileControlClassName,
            "min-h-24",
            showInvalid && "border-destructive focus-visible:ring-destructive/40",
            controlClassName
          )}
        />
      )}
    </Field>
  )
})
