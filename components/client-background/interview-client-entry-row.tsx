"use client"

import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { clientEntryActionButtonClass, statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import type { HistoryEntryModel } from "@/lib/client-background/interview-history-entries"

/**
 * FM-10 client entry line: tick (add) / cross (don't add) / Undo / Already recorded.
 */
export function InterviewClientEntryRow({
  model,
  busy = false,
  onTick,
  onCross,
  onUndo,
}: {
  model: HistoryEntryModel
  busy?: boolean
  onTick: () => void
  onCross: () => void
  onUndo: () => void
}) {
  const soft = statusColours[model.tone].soft
  const text =
    model.suffix != null ? `Client: ${model.label} · ${model.suffix}` : `Client: ${model.label}`

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5", soft)}>
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      {model.status === "waiting" ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={clientEntryActionButtonClass}
            disabled={busy}
            aria-label={`Add ${model.what || model.label}`}
            onClick={onTick}
          >
            <Check className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className={clientEntryActionButtonClass}
            disabled={busy}
            aria-label={`Don't add ${model.what || model.label}`}
            onClick={onCross}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : model.status === "ticked" || model.status === "crossed" ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0 px-3"
          disabled={busy}
          onClick={onUndo}
        >
          Undo
        </Button>
      ) : null}
    </div>
  )
}
