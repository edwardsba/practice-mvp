"use client"

import { useState, type ReactNode } from "react"

import { AnswerRow } from "@/components/shared/fields/answer-row"
import { Field } from "@/components/shared/fields/field"
import { requiredStarLook } from "@/lib/ui/message-look"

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
  const [innerChecked, setInnerChecked] = useState(Boolean(defaultChecked))
  const on = checked ?? innerChecked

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
        <AnswerRow
          htmlFor={id}
          selected={on}
          error={showInvalid}
          disabled={disabled}
          control={{
            kind: "tick",
            id: control.id,
            name,
            value: checkboxValue,
            checked,
            defaultChecked,
            onChange: (next) => {
              if (checked === undefined) setInnerChecked(next)
              onChange?.(next)
            },
            disabled,
            required,
            "aria-describedby": control["aria-describedby"],
            "aria-invalid": control["aria-invalid"],
          }}
        >
          {text}
          {!showHeading && requiredMark ? (
            <span className={`ml-1 ${requiredStarLook}`} aria-hidden>
              *
            </span>
          ) : null}
        </AnswerRow>
      )}
    </Field>
  )
}
