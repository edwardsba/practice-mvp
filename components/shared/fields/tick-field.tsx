"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { TickBox } from "@/components/shared/fields/tick-box"
import { cn } from "@/lib/utils"

/**
 * FD-6: a single tick row. Words sit once beside the box.
 * A separate heading is shown only when `rowLabel` is set (e.g. No-show fee type).
 */
export function TickField({
  id,
  label,
  checked,
  defaultChecked,
  onChange,
  hint,
  error,
  invalid,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  client,
  action,
  rowLabel,
  value: checkboxValue,
}: {
  id: string
  label: string
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
  /** Text inside the tick row. When omitted, the label is shown beside the box. */
  rowLabel?: string
  value?: string
}) {
  const showHeading = hideLabel ? false : Boolean(rowLabel)
  const text = rowLabel ?? label
  const showInvalid = Boolean(invalid || error)

  return (
    <Field
      id={id}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={!showHeading}
      client={client}
      action={action}
    >
      {(control) => (
        <label
          htmlFor={id}
          className={cn(
            "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-input px-3 py-3 transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:bg-primary/5",
            showInvalid && "border-destructive"
          )}
        >
          <TickBox
            id={control.id}
            name={name}
            value={checkboxValue}
            checked={checked}
            defaultChecked={defaultChecked}
            onChange={onChange}
            disabled={disabled}
            required={required}
            aria-describedby={control["aria-describedby"]}
            aria-invalid={control["aria-invalid"]}
          />
          <span className="text-base leading-snug lg:text-sm">
            {text}
            {!showHeading && requiredMark ? (
              <span className="ml-1 text-destructive" aria-hidden>
                *
              </span>
            ) : null}
          </span>
        </label>
      )}
    </Field>
  )
}
