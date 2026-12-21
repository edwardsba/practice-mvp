"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { cn } from "@/lib/utils"

/**
 * FD-6: a single tick row.
 */
export function TickField({
  id,
  label,
  checked,
  onChange,
  hint,
  error,
  invalid,
  required,
  disabled,
  hideLabel,
  name,
  client,
  rowLabel,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  disabled?: boolean
  /** When true, the bordered row carries `rowLabel` (or `label`) instead of a Field label. */
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  /** Text inside the tick row when hideLabel (assessment tick questions). */
  rowLabel?: string
}) {
  const text = rowLabel ?? label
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
        <label
          htmlFor={id}
          className={cn(
            "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition-colors",
            checked ? "border-primary bg-primary/5" : "border-input hover:bg-muted/60",
            showInvalid && "border-destructive"
          )}
        >
          <input
            {...control}
            name={name}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked)}
            className="size-4 shrink-0 rounded border border-muted-foreground"
          />
          <span className={cn("text-sm leading-snug", hideLabel && "font-medium")}>
            {text}
            {hideLabel && required ? (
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
