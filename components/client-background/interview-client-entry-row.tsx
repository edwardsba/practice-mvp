"use client"

import {
  ClientAnswerCrossButton,
  ClientAnswerLine,
  ClientAnswerTickButton,
  ClientAnswerUndoButton,
} from "@/components/client-background/client-answer-line"
import { clientAnswerSuffixText, clientAnswerText } from "@/lib/client-background/client-answer-colour"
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
  const text =
    model.suffix != null
      ? clientAnswerSuffixText(model.label, model.suffix)
      : clientAnswerText(model.label)

  return (
    <ClientAnswerLine
      state={model.state}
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
