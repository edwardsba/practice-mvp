/**
 * One colour rule for every client answer line (IV-3, MD.1.1).
 * Nothing else chooses the colour.
 */

export type ClientAnswerState =
  | "waiting"
  | "matches"
  | "settled"
  | "different"
  | "skipped"
  | "in_person"
  | "skipped_yes_no"
  | "in_person_yes_no"
  | "skipped_yes_no_recorded"
  | "in_person_yes_no_recorded"
  | "info"

export type ClientAnswerColour = "client" | "done" | "attention" | "neutral"

/** Colour for a client answer, from its state alone. */
export function clientAnswerColour(state: ClientAnswerState): ClientAnswerColour {
  switch (state) {
    case "waiting":
    case "info":
      return "client"
    case "matches":
    case "settled":
    case "skipped_yes_no_recorded":
    case "in_person_yes_no_recorded":
      return "done"
    case "different":
    case "skipped_yes_no":
    case "in_person_yes_no":
      return "attention"
    case "skipped":
    case "in_person":
      return "neutral"
  }
}

/** The only place these client-answer words are written. */
export const CLIENT_ANSWER_PREFIX = "Client: "
export const CLIENT_SKIPPED = "Client skipped"
export const CLIENT_IN_PERSON = "Client: in person"

/** "Client: " plus the client's words. */
export function clientAnswerText(label: string): string {
  return `${CLIENT_ANSWER_PREFIX}${label}`
}

/** "Client: … · File: …" for a different answer. */
export function clientAnswerFileText(label: string, fileLabel: string): string {
  return `${clientAnswerText(label)} · File: ${fileLabel}`
}

/** "Client: … · …" when a settled line adds a suffix. */
export function clientAnswerSuffixText(label: string, suffix: string): string {
  return `${clientAnswerText(label)} · ${suffix}`
}

/** Compare a client answer with the recorded value. */
export function clientAnswerStateFromCompare(input: {
  matches: boolean
  recordedEmpty: boolean
}): ClientAnswerState {
  if (input.matches) return "matches"
  if (input.recordedEmpty) return "waiting"
  return "different"
}
