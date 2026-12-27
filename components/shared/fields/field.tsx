"use client"

import { type ReactNode } from "react"

import { FieldError } from "@/components/shared/messages"
import { Label } from "@/components/ui/label"
import { requiredStarLook } from "@/lib/ui/message-look"

import { cn } from "@/lib/utils"

export type FieldControlProps = {
  id: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

/**
 * FD-1 anatomy: label above → the control → one help line, or an error that replaces it.
 * A red * is a separate setting (`requiredMark`); `required` still marks the control.
 * FD-10: a button that goes with the field is `action`, on its own line under the help or error.
 * `className` is for shared fields only. Pages do not pass layout classes.
 */
export function Field({
  id,
  htmlFor,
  label,
  requiredMark,
  hint,
  error,
  invalid,
  hideLabel,
  client,
  action,
  className,
  children,
}: {
  id?: string
  /** @deprecated Prefer `id`. */
  htmlFor?: string
  label: string
  required?: boolean
  /** Show a red * after the label. Independent of `required`. */
  requiredMark?: boolean
  hint?: string
  error?: string | null
  /** Red outline only. The surrounding form already shows the message. */
  invalid?: boolean
  hideLabel?: boolean
  client?: ReactNode
  /** A button that goes with this field. Shown under the help line or error. */
  action?: ReactNode
  className?: string
  children: ReactNode | ((control: FieldControlProps) => ReactNode)
}) {
  const fieldId = id ?? htmlFor ?? "field"
  const labelId = `${fieldId}-label`
  const showInvalid = Boolean(invalid || error)
  const errorId = error ? `${fieldId}-error` : undefined
  const hintId = !error && hint ? `${fieldId}-hint` : undefined
  const describedBy = errorId ?? hintId
  const control: FieldControlProps = {
    id: fieldId,
    "aria-describedby": describedBy,
    "aria-invalid": showInvalid || undefined,
  }

  return (
    <div className={cn("w-full min-w-0 space-y-1.5", className)}>
      {hideLabel ? (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      ) : (
        <Label id={labelId} htmlFor={fieldId} className="text-sm font-medium leading-none text-foreground">
          {label}
          {requiredMark ? (
            <span className={requiredStarLook} aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </Label>
      )}
      {client}
      {typeof children === "function" ? children(control) : children}
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : hint ? (
        <p id={hintId} className="text-[13px] leading-snug text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {action ? (
        <div className="flex justify-start has-[[data-button-row]]:w-full sm:has-[[data-button-row]]:w-auto [&>[data-button-row]]:w-full sm:[&>[data-button-row]]:w-auto">
          {action}
        </div>
      ) : null}
    </div>
  )
}
