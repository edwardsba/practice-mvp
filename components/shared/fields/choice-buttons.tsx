"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { cn } from "@/lib/utils"

/**
 * Tap buttons for short choice lists (FD-2).
 * A full member of the shared set. The screen chooses this kind; it does not
 * become rows or a dropdown by counting options.
 */
export function ChoiceButtons({
  id,
  label,
  value,
  onChange,
  options,
  hint,
  error,
  required,
  disabled,
  hideLabel,
  client,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; disabled?: boolean }[]
  hint?: string
  error?: string | null
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  client?: ReactNode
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
      <div
        id={id}
        role="group"
        aria-labelledby={hideLabel ? undefined : `${id}-label`}
        aria-label={hideLabel ? label : undefined}
        className="flex flex-wrap gap-2"
      >
        {options.map((option) => {
          const selected = value === option.value
          return (
            <button
              key={option.value || "__empty"}
              type="button"
              disabled={disabled || option.disabled}
              className={cn(
                "inline-flex min-h-10 items-center rounded-md border px-3 text-sm",
                selected
                  ? "border-primary bg-primary/10 font-medium text-foreground"
                  : "border-input bg-transparent text-foreground hover:bg-muted",
                (disabled || option.disabled) && "cursor-not-allowed opacity-50"
              )}
              aria-pressed={selected}
              onClick={() => {
                if (option.disabled) return
                onChange(option.value)
              }}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </Field>
  )
}
