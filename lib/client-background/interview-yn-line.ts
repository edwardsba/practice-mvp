/**
 * FM-9 Yes / No line model — pure. Colour and notes for confirming a client's Yes / No.
 * Used first in interview section 8; later sections 3/5/6/9.
 */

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

export type YnLineModel = {
  tone: YnLineTone
  /** Full left text, including "Client: " when applicable. */
  leftText: string
  /** Client Yes/No for outlining; null when the client didn't give Yes/No. */
  clientYesNo: YnRecorded
  /** File answer shown on the buttons; null = neither selected. */
  recorded: YnRecorded
  note: string | null
  /** Yellow: Confirm waits ("Answer N questions first"). */
  needsAnswer: boolean
  /** Purple: counts toward "Accept N client changes". */
  isClientChange: boolean
}

export const ASK_IN_SESSION = "Ask in session."
export const DIFFERENT_FROM_CLIENT =
  "Different from the client. Check and tap the right answer."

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
      return "Client: not answered"
    case "not_sure":
      return "Client: Not sure"
    case "in_person":
      return "Client: I'd rather talk about it in person"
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
 */
export function ynLineModel(input: {
  source: YnClientSource
  recorded: YnRecorded
  confirmed: boolean
}): YnLineModel {
  const leftText = leftTextFor(input.source)
  const client = clientYesNo(input.source)
  const recorded = input.recorded
  const base = {
    leftText,
    clientYesNo: client,
    recorded,
  }

  // Practitioner chose in this session → always green (final).
  if (input.confirmed && recorded !== null) {
    return {
      ...base,
      tone: "done",
      note: null,
      needsAnswer: false,
      isClientChange: false,
    }
  }

  // Matches the client's Yes/No → green.
  if (client !== null && recorded === client) {
    return {
      ...base,
      tone: "done",
      note: null,
      needsAnswer: false,
      isClientChange: false,
    }
  }

  // Client Yes/No, nothing on file → purple (one-tap confirm).
  if (client !== null && recorded === null) {
    return {
      ...base,
      tone: "client",
      note: null,
      needsAnswer: false,
      isClientChange: true,
    }
  }

  // Carried-over mismatch (recorded differs, not confirmed) → yellow.
  if (client !== null && recorded !== null && recorded !== client && !input.confirmed) {
    return {
      ...base,
      tone: "attention",
      note: DIFFERENT_FROM_CLIENT,
      needsAnswer: true,
      isClientChange: false,
    }
  }

  // Blank / in person / not asked / no self-report → yellow until Yes/No recorded.
  if (recorded === null) {
    return {
      ...base,
      tone: "attention",
      note: ASK_IN_SESSION,
      needsAnswer: true,
      isClientChange: false,
    }
  }

  // File has Yes/No but client didn't (blank/in_person/not_asked) and not confirmed
  // → still yellow until the practitioner taps to confirm.
  return {
    ...base,
    tone: "attention",
    note: ASK_IN_SESSION,
    needsAnswer: true,
    isClientChange: false,
  }
}
