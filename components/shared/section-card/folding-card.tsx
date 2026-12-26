"use client"

import { useId, useState, type ReactNode } from "react"

import {
  FoldBody,
  FoldHeading,
} from "@/components/shared/section-card/fold-heading"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  SectionNumberBadge,
  SectionStatusPill,
} from "@/components/shared/section-status-pill"
import type { SectionStatus } from "@/lib/section-status"
import { sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { assertFoldingCardPage } from "@/lib/ui/section-folding"
import { interviewSectionNumberClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * One folding card (PG-9). Same look as SectionCard. The whole heading is
 * the button. The body stays in the page when closed, and is only hidden.
 */
export function FoldingCard({
  page,
  title,
  id,
  letter,
  progress,
  interviewNumber,
  summary,
  notAsked,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  highlighted,
  children,
}: {
  page: string
  title: ReactNode
  id?: string
  letter?: Pick<SectionStatus, "letter" | "status"> & { isCurrent?: boolean }
  progress?: Pick<
    SectionStatus,
    | "status"
    | "left"
    | "toConfirm"
    | "hasDefaults"
    | "clientChanges"
    | "toCheck"
    | "warnings"
    | "toLink"
  >
  interviewNumber?: boolean
  summary?: ReactNode
  notAsked?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  highlighted?: boolean
  children?: ReactNode
}) {
  assertFoldingCardPage(page)
  const generatedId = useId()
  const bodyId = `${id ?? generatedId}-body`
  const headingId = `${id ?? generatedId}-heading`
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const isControlled = openProp !== undefined
  const open = notAsked
    ? false
    : isControlled
      ? Boolean(openProp)
      : uncontrolledOpen

  function setOpen(next: boolean) {
    if (notAsked) return
    if (!isControlled) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  return (
    <Card
      id={id}
      className={cn(
        "scroll-mt-36 gap-4 py-4 shadow-sm transition-colors duration-300",
        sectionSaveHighlightClass(Boolean(highlighted)),
      )}
    >
      <CardHeader className="grid-rows-1 items-center px-4 py-0">
        <FoldHeading
          open={open}
          disabled={notAsked}
          bodyId={bodyId}
          headingId={headingId}
          onToggle={() => setOpen(!open)}
        >
          {letter ? (
            <SectionNumberBadge
              section={letter}
              className={
                interviewNumber ? interviewSectionNumberClass : undefined
              }
            />
          ) : null}
          <span className="min-w-0 flex-1 text-base font-semibold break-words">
            {title}
          </span>
          {notAsked ? (
            <span className="text-xs text-muted-foreground">Not asked</span>
          ) : (
            <>
              {progress ? <SectionStatusPill section={progress} /> : null}
              {!open && summary ? (
                <span className="max-w-[45%] truncate text-xs font-normal text-muted-foreground">
                  {summary}
                </span>
              ) : null}
            </>
          )}
        </FoldHeading>
      </CardHeader>
      <FoldBody id={bodyId} open={open}>
        <CardContent className="min-w-0 space-y-4 px-4">{children}</CardContent>
      </FoldBody>
    </Card>
  )
}
