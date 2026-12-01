"use client"

import { ChevronRight } from "lucide-react"

import type { StatusLineModel } from "@/lib/client-background/interview-section-5"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * FM-9 status line for interview section 5 — tap opens the status picker.
 */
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
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left",
        statusColours[model.tone].soft,
        busy && "opacity-60"
      )}
    >
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block text-[11px] font-medium uppercase tracking-wide opacity-80">
          Relationship status
        </span>
        <span className="block text-sm font-semibold">{model.recordedLabel}</span>
        {model.clientLine ? <span className="block text-sm">{model.clientLine}</span> : null}
      </span>
      <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
    </button>
  )
}
