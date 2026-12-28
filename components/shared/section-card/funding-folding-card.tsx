"use client"

import { useId, useState, type ReactNode } from "react"

import {
  FoldBody,
  FoldHeading,
} from "@/components/shared/section-card/fold-heading"
import {
  fundingStrongBorderClass,
  fundingStrongDividerClass,
  fundingStrongFillClass,
} from "@/lib/ui/status-colours"
import { assertFundingFoldingCardPage } from "@/lib/ui/section-folding"
import { cn } from "@/lib/utils"

/**
 * Approved exception for a client's Claims, referrals and funding (PG-9).
 * Dark outline, shaded heading and indented approvals stay as they look today.
 * Heading button, arrow and hidden body are the same code as FoldingCard.
 */
export function FundingFoldingCard({
  page,
  variant,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  id,
  header,
  closedSummary,
  children,
}: {
  page: string
  variant: "strong" | "light"
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  id?: string
  header: ReactNode
  closedSummary?: ReactNode
  children: ReactNode
}) {
  assertFundingFoldingCardPage(page)
  const generatedId = useId()
  const bodyId = `${id ?? generatedId}-body`
  const headingId = `${id ?? generatedId}-heading`
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const isControlled = openProp !== undefined
  const open = isControlled ? Boolean(openProp) : uncontrolledOpen

  function setOpen(next: boolean) {
    if (!isControlled) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  return (
    <div
      id={id}
      data-slot="card"
      className={cn(
        "scroll-mt-24 overflow-hidden rounded-lg",
        variant === "strong"
          ? fundingStrongBorderClass
          : "ml-3 border border-border bg-background sm:ml-4",
      )}
    >
      <FoldHeading
        open={open}
        bodyId={bodyId}
        headingId={headingId}
        onToggle={() => setOpen(!open)}
        arrowClassName="mt-1 size-5"
        className={cn(
          "items-start px-3 py-2.5 transition-colors hover:bg-muted/40",
          variant === "strong" && fundingStrongFillClass,
          open && variant === "strong" && fundingStrongDividerClass,
        )}
      >
        <div className="min-w-0 flex-1 space-y-1 break-words [overflow-wrap:break-word]">
          {header}
          {!open && closedSummary ? (
            <div className="min-w-0 text-sm text-muted-foreground break-words [overflow-wrap:break-word]">
              {closedSummary}
            </div>
          ) : null}
        </div>
      </FoldHeading>
      <FoldBody
        id={bodyId}
        open={open}
        className="min-w-0 space-y-4 px-3 py-3 break-words [overflow-wrap:anywhere]"
      >
        {children}
      </FoldBody>
    </div>
  )
}
