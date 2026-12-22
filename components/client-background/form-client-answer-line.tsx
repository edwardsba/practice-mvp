"use client"

import type { FormClientAnswerState } from "@/lib/client-background/form-client-answer"
import { CLIENT_IN_PERSON, CLIENT_SKIPPED } from "@/lib/client-background/interview-yn-line"
import {
  clientSuggestionRowClass,
  clientUseButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * Small client self-report line shown under a section form field (interview only).
 * - none: nothing
 * - empty: purple "Client: …" + Use
 * - same: green "Client: …"
 * - different: yellow "Client: …" + Use
 * - skipped / in_person: grey shared skipped and in-person words
 */
export function FormClientAnswerLine({
  state,
  onUse,
  fieldLabel,
}: {
  state: FormClientAnswerState
  onUse?: (value: string) => void
  fieldLabel: string
}) {
  if (state.kind === "none") return null

  if (state.kind === "skipped") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.neutral.soft)}>
        {CLIENT_SKIPPED}
      </p>
    )
  }

  if (state.kind === "in_person") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.neutral.soft)}>
        {CLIENT_IN_PERSON}
      </p>
    )
  }

  if (state.kind === "same") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.done.soft)}>
        Client: {state.label}
      </p>
    )
  }

  if (state.kind === "different") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-2.5 py-1.5",
          statusColours.attention.soft
        )}
      >
        <p className={cn("min-w-0 break-words text-xs", statusColours.attention.text)}>
          Client: {state.label}
        </p>
        {onUse ? (
          <button
            type="button"
            className={clientUseButtonClass}
            aria-label={`Use client's answer for ${fieldLabel}: ${state.label}`}
            onClick={() => onUse(state.apply)}
          >
            Use
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div className={clientSuggestionRowClass}>
      <p className={cn("min-w-0 break-words text-xs", statusColours.client.text)}>
        Client: {state.label}
      </p>
      {onUse ? (
        <button
          type="button"
          className={clientUseButtonClass}
          aria-label={`Use client's answer for ${fieldLabel}: ${state.label}`}
          onClick={() => onUse(state.apply)}
        >
          Use
        </button>
      ) : null}
    </div>
  )
}
