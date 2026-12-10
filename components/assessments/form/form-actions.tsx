"use client"

import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { SubmitErrorLine } from "@/components/assessments/form/submit-error-line"
import { cn } from "@/lib/utils"

/**
 * End-of-form buttons (AT-13, BT-8, FM-14). Never floating.
 * &lt;640px: primary full width, secondary full width underneath.
 * ≥640px (sm): side by side at the right — secondary left, primary right.
 */
export function FormActions({
  errorMessage,
  primaryLabel,
  primaryPendingLabel = "Submitting…",
  pending = false,
  primaryDisabled = false,
  onPrimary,
  primaryType = "button",
  secondaryLabel,
  onSecondary,
  secondaryDisabled = false,
  className,
}: {
  errorMessage?: string | null
  primaryLabel: string
  primaryPendingLabel?: string
  pending?: boolean
  primaryDisabled?: boolean
  onPrimary?: () => void
  primaryType?: "button" | "submit"
  secondaryLabel?: string
  onSecondary?: () => void
  secondaryDisabled?: boolean
  className?: string
}): ReactNode {
  const showSecondary = Boolean(secondaryLabel && onSecondary)

  return (
    <div className={cn("space-y-3", className)}>
      <SubmitErrorLine message={errorMessage} />
      <div
        className={cn(
          // Mobile (BT-8): primary full-width on top, secondary underneath → col-reverse.
          // sm+: secondary left, primary right → row with secondary first in the DOM.
          "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
        )}
      >
        {showSecondary ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:w-auto"
            disabled={secondaryDisabled || pending}
            onClick={onSecondary}
          >
            {secondaryLabel}
          </Button>
        ) : null}
        <Button
          type={primaryType}
          className="min-h-11 w-full sm:w-auto"
          disabled={primaryDisabled || pending}
          onClick={primaryType === "button" ? onPrimary : undefined}
        >
          {pending ? primaryPendingLabel : primaryLabel}
        </Button>
      </div>
    </div>
  )
}
