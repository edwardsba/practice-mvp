"use client"

import { type ReactNode } from "react"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export type FieldControlProps = {
  id: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

/**
 * FD-1 anatomy: label above → control → one help line, or an error that replaces it.
 * Every shared field wraps its control in this.
 *
 * `required` keeps the control required for validation/FormData.
 * `showRequiredMark` draws the red * — only when the screen asks (main had stars
 * on some forms only). Later Ben can turn stars on everywhere from one place.
 */
export function Field({
  id,
  htmlFor,
  label,
  required,
  showRequiredMark,
  hint,
  error,
  invalid,
  hideLabel,
  client,
  className,
  children,
}: {
  id?: string
  /** @deprecated Prefer `id`. */
  htmlFor?: string
  label: string
  required?: boolean
  /** Red * after the label. Independent of `required` (FD.2.1). */
  showRequiredMark?: boolean
  hint?: string
  error?: string | null
  /** Red outline only. The surrounding form already shows the message. */
  invalid?: boolean
  hideLabel?: boolean
  client?: ReactNode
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
    <div className={cn("min-w-0 space-y-1.5", className)} data-required={required || undefined}>
      {hideLabel ? null : (
        <Label
          id={labelId}
          htmlFor={fieldId}
          className="text-sm font-medium leading-none"
        >
          {label}
          {showRequiredMark ? (
            <span className="text-destructive" aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </Label>
      )}
      {client}
      {typeof children === "function" ? children(control) : children}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[13px] leading-snug text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
