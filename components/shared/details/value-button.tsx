"use client"

import type { ReactNode, Ref } from "react"

import { cn } from "@/lib/utils"

/** A saved value that opens the form to change it (DP-3, BT-6). */
export function ValueButton({
  onClick,
  children,
  ariaLabel,
  disabled,
  buttonRef,
}: {
  onClick: () => void
  children: ReactNode
  ariaLabel?: string
  disabled?: boolean
  buttonRef?: Ref<HTMLButtonElement | HTMLDivElement>
}) {
  return (
    <div
      ref={buttonRef as Ref<HTMLDivElement> | undefined}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      onKeyDown={(event) => {
        if (disabled) return
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onClick()
        }
      }}
      className={cn(
        "relative block w-full cursor-pointer text-left text-sm font-medium text-foreground",
        "underline decoration-muted-foreground/50 decoration-1 underline-offset-4",
        "break-words [overflow-wrap:anywhere]",
        "after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      {children}
    </div>
  )
}
