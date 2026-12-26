"use client"

import { ChevronDown } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** Shared heading button, arrow and open state for FoldingCard and FundingFoldingCard. */
export function FoldHeading({
  open,
  disabled,
  bodyId,
  headingId,
  onToggle,
  children,
  arrowClassName,
  className,
}: {
  open: boolean
  disabled?: boolean
  bodyId: string
  headingId: string
  onToggle: () => void
  children: ReactNode
  arrowClassName?: string
  className?: string
}) {
  return (
    <h2 id={headingId} className="min-w-0 w-full">
      <button
        type="button"
        className={cn(
          "flex min-h-11 w-full min-w-0 items-center gap-3 text-left",
          className
        )}
        aria-expanded={open}
        aria-controls={bodyId}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onToggle()
        }}
      >
        {children}
        {disabled ? null : (
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
              arrowClassName
            )}
            aria-hidden
          />
        )}
      </button>
    </h2>
  )
}

export function FoldBody({
  id,
  open,
  children,
  className,
}: {
  id: string
  open: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div
      id={id}
      hidden={!open}
      inert={!open ? true : undefined}
      aria-hidden={!open}
      className={className}
    >
      {children}
    </div>
  )
}
