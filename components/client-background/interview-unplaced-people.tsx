"use client"

import { ChevronRight } from "lucide-react"

import type { UnplacedPersonRow } from "@/lib/client-background/interview-section-5"
import { clientUnplacedRowClass, statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * FM-10 purple panel: self-report people not yet placed or deleted (section 5).
 */
export function InterviewUnplacedPeople({
  rows,
  onSelect,
}: {
  rows: UnplacedPersonRow[]
  onSelect: (row: UnplacedPersonRow) => void
}) {
  if (rows.length === 0) return null
  return (
    <div className={cn("space-y-2 p-3", statusColours.client.soft)}>
      <p className="text-sm font-semibold">From the self-report, not placed yet</p>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.fieldKey}>
            <button type="button" onClick={() => onSelect(row)} className={clientUnplacedRowClass}>
              <span className="min-w-0 flex-1">{row.rowLabel}</span>
              <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
