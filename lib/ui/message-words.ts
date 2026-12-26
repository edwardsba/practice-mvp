/**
 * Shared message wording (MS). Sentence case, curly apostrophes, and a full
 * stop on every whole sentence. Pages, actions and routes call these helpers
 * and never write their own.
 */

const APOS = "\u2019"

function curly(text: string): string {
  return text.replace(/'/g, APOS)
}

function sentence(text: string): string {
  const trimmed = curly(text.trim())
  if (!trimmed) return trimmed
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

function startsWithCapital(text: string): boolean {
  return /^[A-Z“"]/.test(text.trim())
}

/**
 * `couldNot("save")` → "Couldn’t save. Try again."
 * `couldNot("send", "the email")` → "Couldn’t send the email. Try again."
 * A known reason replaces "Try again.":
 * `couldNot("save", "the report", "The client wasn’t found.")`
 * `couldNot("save", "The client wasn’t found.")`
 * Pass `{ tryAgain: false }` when trying again cannot work and there is no reason.
 */
export function couldNot(
  action: string,
  objectOrReason?: string | { object?: string; reason?: string; tryAgain?: boolean },
  reason?: string,
): string {
  let object: string | undefined
  let known: string | undefined
  let tryAgain = true

  if (objectOrReason && typeof objectOrReason === "object") {
    object = objectOrReason.object
    known = objectOrReason.reason
    if (objectOrReason.tryAgain === false) tryAgain = false
  } else if (reason) {
    object = objectOrReason
    known = reason
  } else if (objectOrReason && startsWithCapital(objectOrReason)) {
    known = objectOrReason
  } else {
    object = objectOrReason
  }

  const verb = curly(action.trim())
  const thing = object ? ` ${curly(object.trim())}` : ""
  const head = sentence(`Couldn${APOS}t ${verb}${thing}`)
  if (known) return `${head} ${sentence(known)}`
  if (tryAgain) return `${head} Try again.`
  return head
}

/** Assessment missed question (AT-24). */
export function answerThis(): string {
  return "Please answer this question."
}

/** Form field that needs a typed value. `enter("a name")` → "Enter a name." */
export function enter(what: string): string {
  return sentence(`Enter ${what.trim()}`)
}

/** Form field that needs a choice. `choose("a profession")` → "Choose a profession." */
export function choose(what: string): string {
  return sentence(`Choose ${what.trim()}`)
}

/** Loading, saving, sending, uploading, preparing. `working("Loading")` → "Loading…" */
export function working(action: string): string {
  const stem = curly(action.trim()).replace(/[.…]+$/, "")
  return `${stem}…`
}

/**
 * Empty list. `emptyList("claims")` → "No claims yet."
 * Where "yet" would be wrong: `emptyList("appointments today", { yet: false })`
 * → "No appointments today."
 */
export function emptyList(thing: string, options?: { yet?: boolean }): string {
  const name = curly(thing.trim())
  if (options?.yet === false) return sentence(`No ${name}`)
  return sentence(`No ${name} yet`)
}

/** Kind 4. Used only for a client who has opted out of communications. */
export function optedOutOfCommunications(): string {
  return "This client has opted out of all communications."
}

/** Sign-in failed. Does not say which of the email or password was wrong. */
export function signInFailed(): string {
  return couldNot("sign in", "Check your email and password.")
}

/** AT-24 count line above Submit. A form with one question shows no count. */
export function questionsNeedAnswer(count: number): string {
  if (count <= 0) return ""
  if (count === 1) return sentence("1 question needs an answer")
  return sentence(`${count} questions need an answer`)
}

/** AT-26. Client submit failed. */
export function answersNotSent(): string {
  return "Your answers weren\u2019t sent. Check your connection and try again."
}

/** AT-26. Practitioner signed out mid-form. */
export function signedOutAnswersNotSaved(): string {
  return "You\u2019ve been signed out. Sign in again; your answers weren\u2019t saved."
}

/** Imported result date save failed. */
export function importedDateNotSaved(): string {
  return "Your change wasn\u2019t saved. Check your connection and try again."
}

/** Imported result date: signed out. */
export function signedOutChangeNotSaved(): string {
  return "You\u2019ve been signed out. Sign in again; your change wasn\u2019t saved."
}

/** AT-26 invalid client link. */
export function invalidClientLink(): string {
  return "This link is no longer valid. Please contact the practice if you need a new link."
}

/** Required group on an assessment. */
export function answerAtLeastOne(): string {
  return "Please answer at least one of these."
}

/** Fallback when a caught error has no wording of our own (DT-4, PV-2). */
export function fallbackMessage(): string {
  return couldNot("save")
}
