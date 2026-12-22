"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { cn } from "@/lib/utils"


export type TickLook = "plain" | "row"

/**
 * Single tick. Two looks (FD.2.1):
 * - `plain` — tick box with words beside it (main's Label + Checkbox / native checkbox)
 * - `row` — bordered full-width tick row (assessment ticks, FD-6)
 *
 * When `look="plain"`, the words sit beside the tick only (no label above).
 * Pass `heading` for a separate heading above a plain tick (e.g. No-show fee type).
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
  showRequiredMark,
  disabled,
  hideLabel,
  name,
  client,
  rowLabel,
  value: checkboxValue,
  look = "row",
  heading,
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
  showRequiredMark?: boolean
  disabled?: boolean
  /** When true with look=row, the bordered row carries `rowLabel` (or `label`) instead of a Field label. */
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  /** Text inside the tick row when hideLabel (assessment tick questions). */
  rowLabel?: string
  /** Native checkbox value for server-action forms. */
  value?: string
  look?: TickLook
  /** Optional heading above a plain tick (kept separate from the tick words). */
  heading?: string
}) {
  const text = rowLabel ?? label
  const showInvalid = Boolean(invalid || error)
  const controlled = checked !== undefined
  const plain = look === "plain"

  return (
    <Field
      id={id}
      label={label}
      required={required}
      showRequiredMark={showRequiredMark}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={plain || hideLabel}
      client={client}
    >
      {(control) => {
        const input = (
          <input
            {...control}
            name={name}
            type="checkbox"
            value={checkboxValue}
            {...(controlled
              ? { checked, onChange: (event) => onChange?.(event.target.checked) }
              : {
                  defaultChecked,
                  onChange: onChange ? (event) => onChange(event.target.checked) : undefined,
                })}
            disabled={disabled}
            className={
              plain
                ? "size-4 shrink-0 rounded border border-input"
                : "size-4 shrink-0 rounded border border-muted-foreground"
            }
          />
        )

        if (plain) {
          return (
            <div className="space-y-1.5">
              {heading ? (
                <p id={`${id}-heading`} className="text-sm font-medium leading-none">
                  {heading}
                </p>
              ) : null}
              <label
                htmlFor={id}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-2 text-sm",
                  showInvalid && "text-destructive"
                )}
              >
                {input}
                <span>{text}</span>
              </label>
            </div>
          )
        }

        return (
          <label
            htmlFor={id}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-input px-3 py-3 transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:bg-primary/5",
              showInvalid && "border-destructive"
            )}
          >
            {input}
            <span className={cn("text-sm leading-snug", hideLabel && "font-medium")}>
              {text}
              {(hideLabel || showRequiredMark) && showRequiredMark ? (
                <span className="ml-1 text-destructive" aria-hidden>
                  *
                </span>
              ) : null}
            </span>
          </label>
        )
      }}
    </Field>
  )
}
