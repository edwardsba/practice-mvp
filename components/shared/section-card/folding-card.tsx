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

type FrameProps = Parameters<typeof FoldingCardFrame>[0]

/**
 * One folding card (PG-9). Same look as SectionCard. The whole heading is
 * the button. The body stays in the page when closed, and is only hidden.
 */
export function FoldingCard({ page, ...props }: FrameProps & { page: string }) {
  assertFoldingCardPage(page)
  return <FoldingCardFrame {...props} />
}

/** How a folding card is drawn. Only FoldingCard and PreviousVersions (DP-11) use it. */
export function FoldingCardFrame({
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
  always,
  children,
}: {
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
  /** A yellow or red box that must be seen, so it shows closed as well as open. */
  always?: ReactNode
  children?: ReactNode
}) {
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

  const showSummary = !notAsked && !open && Boolean(summary)

  return (
    <Card
      id={id}
      className={cn(
        "scroll-mt-36 gap-4 py-4 shadow-sm transition-colors duration-300",
        sectionSaveHighlightClass(Boolean(highlighted)),
      )}
    >
      <CardHeader className="min-w-0 grid-rows-1 items-center px-4 py-0">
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
              className={cn(
                "shrink-0",
                interviewNumber ? interviewSectionNumberClass : undefined,
              )}
            />
          ) : null}
          <span
            data-fold-title=""
            className={cn(
              "min-w-0 text-base font-semibold break-words [overflow-wrap:break-word]",
              showSummary ? "flex-[0_1_auto]" : "flex-[1_1_auto]",
            )}
          >
            {title}
          </span>
          {notAsked ? (
            <span className="shrink-0 text-xs text-muted-foreground">Not asked</span>
          ) : (
            <>
              {progress ? (
                <SectionStatusPill section={progress} className="shrink-0" />
              ) : null}
              {showSummary ? (
                <span data-fold-summary="" className="@container min-w-0 flex-[1_1_0%]">
                  <span className="block min-w-0 truncate text-right text-xs font-normal text-muted-foreground @max-[4rem]:hidden">
                    {summary}
                  </span>
                </span>
              ) : null}
            </>
          )}
        </FoldHeading>
      </CardHeader>
      {always ? <CardContent className="min-w-0 space-y-4 px-4">{always}</CardContent> : null}
      <FoldBody id={bodyId} open={open} className="min-w-0">
        <CardContent className="min-w-0 space-y-4 px-4 break-words [overflow-wrap:anywhere]">
          {children}
        </CardContent>
      </FoldBody>
    </Card>
  )
}
