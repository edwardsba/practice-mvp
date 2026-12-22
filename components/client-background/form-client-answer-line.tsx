"use client"

import {
  ClientAnswerLine,
  ClientAnswerUseButton,
} from "@/components/client-background/client-answer-line"
import {
  CLIENT_IN_PERSON,
  CLIENT_SKIPPED,
  clientAnswerText,
} from "@/lib/client-background/client-answer-colour"
import type { FormClientAnswerState } from "@/lib/client-background/form-client-answer"

/**
 * Client self-report line under a section form field (interview only).
 * Draws the shared ClientAnswerLine.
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
    return <ClientAnswerLine state="skipped" text={CLIENT_SKIPPED} />
  }
  if (state.kind === "in_person") {
    return <ClientAnswerLine state="in_person" text={CLIENT_IN_PERSON} />
  }
  if (state.kind === "same") {
    return <ClientAnswerLine state="matches" text={clientAnswerText(state.label)} />
  }
  if (state.kind === "different") {
    return (
      <ClientAnswerLine
        state="different"
        text={clientAnswerText(state.label)}
        actions={
          onUse ? (
            <ClientAnswerUseButton
              label="Use"
              ariaLabel={`Use client's answer for ${fieldLabel}: ${state.label}`}
              onClick={() => onUse(state.apply)}
            />
          ) : null
        }
      />
    )
  }
  if (state.kind === "empty") {
    return (
      <ClientAnswerLine
        state="waiting"
        text={clientAnswerText(state.label)}
        actions={
          onUse ? (
            <ClientAnswerUseButton
              label="Use"
              ariaLabel={`Use client's answer for ${fieldLabel}: ${state.label}`}
              onClick={() => onUse(state.apply)}
            />
          ) : null
        }
      />
    )
  }
  return null
}
