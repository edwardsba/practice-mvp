/**
 * FM-9 Yes / No line model — pure. Colour and notes for confirming a client's Yes / No.
 * Used first in interview section 8; later sections 3/5/6/9.
 * Colour comes from clientAnswerColour.
 */

import {
  clientAnswerColour,
  type ClientAnswerState,
} from "@/lib/client-background/client-answer-colour"

export type YnRecorded = "yes" | "no" | null

/** How the self-report answered this question (or why there is no answer). */
export type YnClientSource =
  | { kind: "yes" }
  | { kind: "no" }
  | { kind: "blank" }
  | { kind: "not_sure" }
  | { kind: "in_person" }
  | { kind: "not_in_self_report" }
  | { kind: "no_self_report" }

export type YnLineTone = "client" | "done" | "attention"

function ynTone(state: ClientAnswerState): YnLineTone {
  const tone = clientAnswerColour(state)
  if (tone === "neutral") return "attention"
  return tone
}

/** Interview wording for a skipped or in-person client answer. */
export const CLIENT_SKIPPED = "Client skipped"
export const CLIENT_IN_PERSON = "Client: in person"

export type YnClientKind = YnClientSource["kind"] | "skipped"

export type YnLineModel = {
  tone: YnLineTone | null
  /** Full left text, including "Client: " when applicable. */
  leftText: string
  /** What the client answered. Warnings read this, never the words. */
  clientKind: YnClientKind
  /** Client Yes/No for outlining; null when the client didn't give Yes/No. */
  clientYesNo: YnRecorded
  /** File answer shown on the buttons; null = neither selected. */
  recorded: YnRecorded
  note: string | null
  /** Yellow: Confirm waits ("Answer N questions first"). */
  needsAnswer: boolean
  /** Purple: counts toward "Accept N client changes". */
  isClientChange: boolean
  /** When entries sit under the heading, No is disabled until they're removed. */
  noDisabled: boolean
}

export const DIFFERENT_FROM_CLIENT =
  "Different from the client. Check and tap the right answer."

export const NO_DISABLED_TITLE = "Remove the entries first to answer No"

/**
 * Stored interview answers for FM-9 sections (8 / 9): `not_applicable` reads as
 * unanswered so the question is asked again (yellow).
 */
export function ynRecordedFromStored(
  value: string | null | undefined
): YnRecorded {
  if (value === "yes") return "yes"
  if (value === "no") return "no"
  return null
}

function leftTextFor(source: YnClientSource): string {
  switch (source.kind) {
    case "yes":
      return "Client: Yes"
    case "no":
      return "Client: No"
    case "blank":
      return CLIENT_SKIPPED
    case "not_sure":
      return "Client: Not sure"
    case "in_person":
      return CLIENT_IN_PERSON
    case "not_in_self_report":
      return "Not in the self-report"
    case "no_self_report":
      return "No self-report"
  }
}

function clientYesNo(source: YnClientSource): YnRecorded {
  if (source.kind === "yes") return "yes"
  if (source.kind === "no") return "no"
  return null
}

/**
 * Build the Yes / No line state from the self-report source and the file answer.
 * `confirmed` is true when the practitioner tapped Yes/No in this interview
 * (or Accept used the client's answer).
 * `hasEntries` is true when the heading has an issue or event under it — the
 * line then reads Yes and No is disabled.
 */
export function ynLineModel(input: {
  source: YnClientSource
  recorded: YnRecorded
  confirmed: boolean
  hasEntries?: boolean
}): YnLineModel {
  const leftText = leftTextFor(input.source)
  const client = clientYesNo(input.source)

  // Entries under the heading lock the answer to Yes (same as the old tree lock).
  if (input.hasEntries) {
    const base = {
      leftText,
      clientKind: input.source.kind,
      clientYesNo: client,
      recorded: "yes" as const,
      noDisabled: true,
    }
    // Client said No and the practitioner hasn't confirmed Yes yet → yellow.
    if (client === "no" && !(input.confirmed && input.recorded === "yes")) {
      return {
        ...base,
        tone: ynTone("different"),
        note: DIFFERENT_FROM_CLIENT,
        needsAnswer: true,
        isClientChange: false,
      }
    }
    return {
      ...base,
      tone: ynTone("matches"),
      note: null,
      needsAnswer: false,
      isClientChange: false,
    }
  }

  const recorded = input.recorded
  const base = {
    leftText,
    clientKind: input.source.kind,
    clientYesNo: client,
    recorded,
    noDisabled: false,
  }

  // Practitioner chose in this session → always green (final).
  if (input.confirmed && recorded !== null) {
    return {
      ...base,
      tone: ynTone("settled"),
      note: null,
      needsAnswer: false,
      isClientChange: false,
    }
  }

  // Matches the client's Yes/No → green.
  if (client !== null && recorded === client) {
    return {
      ...base,
      tone: ynTone("matches"),
      note: null,
      needsAnswer: false,
      isClientChange: false,
    }
  }

  // Client Yes/No, nothing on file → purple (one-tap confirm).
  if (client !== null && recorded === null) {
    return {
      ...base,
      tone: ynTone("waiting"),
      note: null,
      needsAnswer: false,
      isClientChange: true,
    }
  }

  // Carried-over mismatch (recorded differs, not confirmed) → yellow.
  if (client !== null && recorded !== null && recorded !== client && !input.confirmed) {
    return {
      ...base,
      tone: ynTone("different"),
      note: DIFFERENT_FROM_CLIENT,
      needsAnswer: true,
      isClientChange: false,
    }
  }

  // Blank / in person / not asked / no self-report → yellow until Yes/No recorded.
  // Colour alone says to ask; no note.
  if (recorded === null) {
    return {
      ...base,
      tone: ynTone("skipped_yes_no"),
      note: null,
      needsAnswer: true,
      isClientChange: false,
    }
  }

  // File has Yes/No but client didn't (blank/in_person/not_asked) and not confirmed
  // → still yellow until the practitioner taps to confirm.
  return {
    ...base,
    tone: ynTone("skipped_yes_no"),
    note: null,
    needsAnswer: true,
    isClientChange: false,
  }
}

function recordedOf(recorded: boolean | null): YnRecorded {
  if (recorded === true) return "yes"
  if (recorded === false) return "no"
  return null
}

/**
 * The only place a section row turns the client's answer into a Yes / No line.
 * Yes / No colours stay as the row already compares them. Skipped and in person
 * are yellow until Yes or No is recorded, then green. The words sit on the line.
 */
export function ynLineFromRowClient(
  client: {
    kind: "none" | "skipped" | "in_person" | "empty" | "same" | "different"
    label?: string
    fileLabel?: string
    clientYesNo?: boolean
  },
  recorded: boolean | null
): YnLineModel {
  const recordedYn = recordedOf(recorded)
  const clientYesNo: YnRecorded =
    client.clientYesNo === true ? "yes" : client.clientYesNo === false ? "no" : null
  const base = {
    clientYesNo,
    recorded: recordedYn,
    note: null as string | null,
    needsAnswer: false,
    isClientChange: false,
    noDisabled: false,
  }

  if (client.kind === "none") {
    return { ...base, tone: null, leftText: "", clientKind: "not_in_self_report" }
  }
  if (client.kind === "skipped" || client.kind === "in_person") {
    return {
      ...base,
      tone: ynTone(
        recordedYn === null
          ? client.kind === "skipped"
            ? "skipped_yes_no"
            : "in_person_yes_no"
          : client.kind === "skipped"
            ? "skipped_yes_no_recorded"
            : "in_person_yes_no_recorded"
      ),
      leftText: client.kind === "skipped" ? CLIENT_SKIPPED : CLIENT_IN_PERSON,
      clientKind: client.kind,
    }
  }

  const label = client.label ?? ""
  const leftText =
    client.kind === "different"
      ? `Client: ${label} · File: ${client.fileLabel ?? ""}`
      : `Client: ${label}`
  const tone = ynTone(
    client.kind === "empty" ? "waiting" : client.kind === "same" ? "matches" : "different"
  )
  return {
    ...base,
    tone,
    leftText,
    clientKind: clientYesNo === "yes" ? "yes" : clientYesNo === "no" ? "no" : "blank",
  }
}
