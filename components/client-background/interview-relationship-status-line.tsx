"use client"

import { ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import type {
  RelationshipComparisonLineModel,
  StatusLineModel,
} from "@/lib/client-background/interview-section-5"
import type { YnLineTone } from "@/lib/client-background/interview-yn-line"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * Shared coloured comparison line for section 5's three self-report questions:
 * RELATIONSHIP STATUS (tappable picker), PAST RELATIONSHIPS, and CHILDREN.
 * Same layout and colours; only the status line opens a panel.
 */
export function InterviewRelationshipLine({
  label,
  tone,
  primaryText,
  secondaryText,
  onClick,
  busy = false,
  actionLabel,
  onAction,
}: {
  label: string
  tone: YnLineTone
  primaryText: string
  secondaryText?: string | null
  /** When set, the whole line is a tappable button with a chevron (status picker). */
  onClick?: () => void
  busy?: boolean
  /** Optional outlined action button on the right (e.g. "Add child" on yellow Children). */
  actionLabel?: string
  onAction?: () => void
}) {
  const body = (
    <span className="min-w-0 flex-1 space-y-0.5">
      <span className="block text-[11px] font-medium uppercase tracking-wide opacity-80">
        {label}
      </span>
      <span className={cn("block text-sm", secondaryText ? "font-semibold" : "font-medium")}>
        {primaryText}
      </span>
      {secondaryText ? <span className="block text-sm">{secondaryText}</span> : null}
    </span>
  )

  if (onClick) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={onClick}
        className={cn(
          "flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left",
          statusColours[tone].soft,
          busy && "opacity-60"
        )}
      >
        {body}
        <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
      </button>
    )
  }

  return (
    <div
      className={cn(
        "flex min-h-12 w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5",
        statusColours[tone].soft
      )}
    >
      {body}
      {actionLabel && onAction ? (
        <Button type="button" variant="outline" className="min-h-10" disabled={busy} onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

/** Relationship status line — uses the shared InterviewRelationshipLine as a tappable picker. */
export function InterviewRelationshipStatusLine({
  model,
  onClick,
  busy = false,
}: {
  model: StatusLineModel
  onClick: () => void
  busy?: boolean
}) {
  return (
    <InterviewRelationshipLine
      label="Relationship status"
      tone={model.tone}
      primaryText={model.recordedLabel}
      secondaryText={model.clientLine}
      onClick={onClick}
      busy={busy}
    />
  )
}

/** Married before / Other past relationships / Children comparison line — same component, non-tappable. */
export function InterviewRelationshipComparisonLine({
  label,
  model,
  busy = false,
  actionLabel,
  onAction,
}: {
  label: "Married before" | "Other past relationships" | "Children"
  model: RelationshipComparisonLineModel
  busy?: boolean
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <InterviewRelationshipLine
      label={label}
      tone={model.tone}
      primaryText={model.text}
      busy={busy}
      actionLabel={model.showAddAction ? actionLabel : undefined}
      onAction={model.showAddAction ? onAction : undefined}
    />
  )
}
