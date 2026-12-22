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

/** Compare a client answer with the recorded value. */
export function clientAnswerStateFromCompare(input: {
  matches: boolean
  recordedEmpty: boolean
}): ClientAnswerState {
  if (input.matches) return "matches"
  if (input.recordedEmpty) return "waiting"
  return "different"
}
