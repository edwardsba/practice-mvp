import {
  SAVING,
  SENDING,
  SIGNING_IN,
  SUBMITTING,
} from "@/lib/ui/message-words"

/**
 * Shared button words (BT-10, TX-5). Sentence case.
 * A phrase listed here may keep extra words after Save, or start with Add.
 * Pending words come from message-words.ts.
 */

export const SAVE = "Save"
export { SAVING, SENDING, SIGNING_IN, SUBMITTING }
export const SAVE_DRAFT = "Save draft"
export const CANCEL = "Cancel"
export const REMOVE = "Remove"
export const BACK = "Back"
export const NEXT = "Next"
export const SUBMIT = "Submit"
export const SEND = "Send"
export const SIGN_IN = "Sign in"
export const REVIEW_AND_FINALISE = "Review and finalise"
export const ADD_AND_SELECT = "Add and select"
export const NOTHING_TO_RECORD = "Nothing to record"
export const DISCARD = "Discard"
export const DONE = "Done"
export const CONFIRM_SECTION = "Confirm section"

/** Save phrases that keep extra words, because they name a different action. */
export const SAVE_PHRASES = [
  SAVE,
  SAVE_DRAFT,
  "Save and download",
  "Save and send",
  "Save as PDF",
  "Save anyway",
] as const

/** Add / New / Create phrases that are not the add kind. */
export const ADD_WORD_EXCEPTIONS = [ADD_AND_SELECT, "+ Add", "Create new practice", "Create practice", "Create report", "Create appointment", "Create crisis plan", "Create organisation", "Create ›"] as const

export function addWords(thing: string): string {
  const name = thing.trim().replace(/^\+\s*/, "").replace(/^(Add|New|Create)\s+/i, "")
  return `+ Add ${name.charAt(0).toLowerCase()}${name.slice(1)}`
}

export function savingWords(pending: boolean, idle = SAVE, busy = SAVING): string {
  return pending ? busy : idle
}
