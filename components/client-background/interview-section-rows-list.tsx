"use client"

import { InterviewSectionRowView } from "@/components/client-background/interview-section-row"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import type { InterviewSectionRow } from "@/lib/client-background/interview-section-rows"

function rowHasClientLine(row: InterviewSectionRow | undefined): boolean {
  if (!row) return false
  return row.client.kind !== "none" || Boolean(row.clientInfoLine) || Boolean(row.inlineYesNo)
}

/**
 * One list of interview section rows. It owns the gaps and the dividing lines:
 * a line only between two detail lines, never next to a client line or a card.
 */
export function InterviewSectionRowsList({
  rows,
  disabled = false,
  openRow,
  onClientChoice,
  onYesNoSelect,
  onInlineYesNoSelect,
}: {
  rows: readonly InterviewSectionRow[]
  disabled?: boolean
  openRow?: (row: InterviewSectionRow) => (() => void) | undefined
  onClientChoice?: (fieldKey: ClientFieldKey, choice: "used" | "kept") => void
  onYesNoSelect?: (
    fieldKey: HeldYesNoFieldKey,
    value: boolean,
    clientYesNo: boolean | null
  ) => void
  onInlineYesNoSelect?: (key: string, value: boolean) => void
}) {
  return (
    <div>
      {rows.map((row, index) => {
        const previous = rows[index - 1]
        const ruleAbove =
          index > 0 && !rowHasClientLine(previous) && !rowHasClientLine(row)
        return (
          <div key={row.id} className={ruleAbove ? "border-t border-border" : undefined}>
            <InterviewSectionRowView
              row={row}
              disabled={disabled}
              onOpenSection={row.href ? undefined : openRow?.(row)}
              onClientChoice={onClientChoice}
              onYesNoSelect={onYesNoSelect}
              onInlineYesNoSelect={onInlineYesNoSelect}
            />
          </div>
        )
      })}
    </div>
  )
}
