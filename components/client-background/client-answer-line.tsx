"use client"

import type { ReactNode } from "react"
import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  clientAnswerColour,
  clientAnswerStateFromCompare,
  type ClientAnswerState,
} from "@/lib/client-background/client-answer-colour"
import {
  clientEntryActionButtonClass,
  clientUseButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * One client answer line (IV-3). Colour comes only from clientAnswerColour.
 * Text on the left at 14 px; actions on the right. No colour, class, style or size from the caller.
 */
export function ClientAnswerLine({
  state,
  text,
  actions,
}: {
  state: ClientAnswerState
  text: string
  actions?: ReactNode
}) {
  const tone = clientAnswerColour(state)
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5",
        statusColours[tone].soft
      )}
    >
      <p className="min-w-0 flex-1 break-words text-sm">{text}</p>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
  )
}

export function ClientAnswerUseButton({
  label,
  ariaLabel,
  disabled,
  onClick,
}: {
  label: "Use" | "Use client's"
  ariaLabel?: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={clientUseButtonClass}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {label === "Use client's" ? "Use client's" : "Use"}
    </button>
  )
}

export function ClientAnswerKeepButton({
  ariaLabel,
  disabled,
  onClick,
}: {
  ariaLabel: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 shrink-0 px-3"
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      Keep
    </Button>
  )
}

export function ClientAnswerLinkButton({
  disabled,
  onClick,
}: {
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm ${statusColours.client.pill}`}
      disabled={disabled}
      onClick={onClick}
    >
      Link
    </button>
  )
}

export function ClientAnswerTickButton({
  ariaLabel,
  disabled,
  onClick,
}: {
  ariaLabel: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={clientEntryActionButtonClass}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <Check className="size-5" aria-hidden />
    </button>
  )
}

export function ClientAnswerCrossButton({
  ariaLabel,
  disabled,
  onClick,
}: {
  ariaLabel: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={clientEntryActionButtonClass}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <X className="size-5" aria-hidden />
    </button>
  )
}

/** Field form line: match is green, empty record is purple, a different record is yellow. */
export function FieldClientAnswer({
  label,
  matches,
  recordedEmpty,
  onUse,
}: {
  label: string
  matches: boolean
  recordedEmpty: boolean
  onUse?: () => void
}) {
  const state = clientAnswerStateFromCompare({ matches, recordedEmpty })
  return (
    <ClientAnswerLine
      state={state}
      text={`Client: ${label}`}
      actions={
        !matches && onUse ? (
          <ClientAnswerUseButton label="Use" onClick={onUse} />
        ) : null
      }
    />
  )
}

export function ClientAnswerUndoButton({
  disabled,
  onClick,
}: {
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 shrink-0 px-3"
      disabled={disabled}
      onClick={onClick}
    >
      Undo
    </Button>
  )
}
