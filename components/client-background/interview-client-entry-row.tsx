"use client"

import {
  ClientAnswerCrossButton,
  ClientAnswerLine,
  ClientAnswerTickButton,
  ClientAnswerUndoButton,
} from "@/components/client-background/client-answer-line"
import type { ClientAnswerState } from "@/lib/client-background/client-answer-colour"
import type { HistoryEntryModel } from "@/lib/client-background/interview-history-entries"

function entryState(model: HistoryEntryModel): ClientAnswerState {
  if (model.status === "waiting") return "waiting"
  if (model.status === "already_recorded") return "matches"
  return "settled"
}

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
  const text =
    model.suffix != null ? `Client: ${model.label} · ${model.suffix}` : `Client: ${model.label}`

  return (
    <ClientAnswerLine
      state={entryState(model)}
      text={text}
      actions={
        model.status === "waiting" ? (
          <>
            <ClientAnswerTickButton
              ariaLabel={`Add ${model.what || model.label}`}
              disabled={busy}
              onClick={onTick}
            />
            <ClientAnswerCrossButton
              ariaLabel={`Don't add ${model.what || model.label}`}
              disabled={busy}
              onClick={onCross}
            />
          </>
        ) : model.status === "ticked" || model.status === "crossed" ? (
          <ClientAnswerUndoButton disabled={busy} onClick={onUndo} />
        ) : null
      }
    />
  )
}
