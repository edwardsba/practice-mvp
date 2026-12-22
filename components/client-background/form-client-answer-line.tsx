"use client"

import {
  ClientAnswerLine,
  ClientAnswerUseButton,
} from "@/components/client-background/client-answer-line"
import type { FormClientAnswerState } from "@/lib/client-background/form-client-answer"
import { CLIENT_IN_PERSON, CLIENT_SKIPPED } from "@/lib/client-background/interview-yn-line"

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
    return <ClientAnswerLine state="matches" text={`Client: ${state.label}`} />
  }
  if (state.kind === "different") {
    return (
      <ClientAnswerLine
        state="different"
        text={`Client: ${state.label}`}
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
        text={`Client: ${state.label}`}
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
