"use client"

import { forwardRef, useImperativeHandle, type ForwardedRef, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { useGrowing } from "@/components/shared/fields/use-growing"
import { Textarea } from "@/components/ui/textarea"

/** Session notes only. Inline has no border and grows with its words; expanded keeps one. */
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
  const box = useGrowing(value, fullHeight === "inline")
  useImperativeHandle(ref, () => box.current!)
  const frameClassName =
    fullHeight === "inline"
      ? undefined
      : fullHeight === "expanded"
        ? "flex min-h-0 flex-1 flex-col"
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
          ref={box}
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
          aria-invalid={showInvalid || undefined}
          fullHeight={fullHeight}
        />
      )}
    </Field>
  )
})
