"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** A saved value that opens the form to change it (DP-3, BT-6). */
export function ValueButton({
  onClick,
  children,
  ariaLabel,
  disabled,
}: {
  onClick: () => void
  children: ReactNode
  ariaLabel?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 w-full items-center text-left text-sm font-medium text-foreground",
        "underline decoration-muted-foreground/50 decoration-1 underline-offset-4",
        "break-words [overflow-wrap:anywhere]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "disabled:opacity-50"
      )}
    >
      {children}
    </button>
  )
}
