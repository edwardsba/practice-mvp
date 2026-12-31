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

/** A search that finds nothing. `noneMatch("professionals")` → "No professionals match." */
export function noneMatch(things: string): string {
  return sentence(`No ${curly(things.trim())} match`)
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

/** A save that finished. Every saved line says this. */
export function saved(): string {
  return "Saved."
}

export const SAVING = working("Saving")
export const SENDING = working("Sending")
export const FINALISING = working("Finalising")
export const SUBMITTING = working("Submitting")
export const SIGNING_IN = working("Signing in")
export const LOADING = working("Loading")
export const DELETING = working("Deleting")
export const ADDING = working("Adding")
export const STARTING = working("Starting")
export const PREPARING = working("Preparing")
export const RUNNING = working("Running")
export const CREATING = working("Creating")
export const COMPLETING = working("Completing")
export const CONFIRMING = working("Confirming")
export const IMPORTING = working("Importing")
export const UPLOADING = working("Uploading")

/** Confirm-dialog pending words use the title's own verb. */
export function confirmingWords(confirmLabel: string): string {
  const verb = confirmLabel.trim().split(/\s+/)[0] ?? confirmLabel
  if (/e$/i.test(verb)) return working(`${verb.slice(0, -1)}ing`)
  return working(`${verb}ing`)
}

export function copied(): string {
  return "Copied"
}

export function emailSentTo(address: string): string {
  return `Email sent to ${address}.`
}

/** Confirm dialog failure uses the title's own verb. */
export function couldNotConfirm(confirmLabel: string): string {
  const verb = confirmLabel.trim().split(/\s+/)[0]?.toLowerCase() || "save"
  return couldNot(verb)
}

export function notCompletedThisSession(): string {
  return "Not completed this session"
}

/** A report from before letters were saved with it. */
export function reportNeedsLetter(): string {
  return "This report has no letter yet. Open Edit and save it, then finalise."
}

export function clientEmailChanged(): string {
  return couldNot("send", "the email", "The client’s email address has changed. Open the page again.")
}

export function noTreatmentPlan(): string {
  return "No treatment plan"
}

/** After a positive ASQ, on the session note. A prompt, never a rule. */
export function considerLramp(): string {
  return "The ASQ was positive. Consider an LRAMP."
}

/** Names in a sentence: "PHQ-9, GAD-7 and BTP". */
function namesOf(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

/** The one line at the top of a session note. `on` is a date already in words. */
export function questionnairesLine(asked: readonly { name: string; received: boolean }[], on: string): string {
  const missing = asked.filter((item) => !item.received)
  if (missing.length === 0) return `Pre-session questionnaires received ${on}`.trim()
  if (missing.length === asked.length) return "Pre-session questionnaires not received"
  return `${namesOf(missing.map((item) => item.name))} not received`
}

/** The PHQ-9's question 9, when it wasn't "Not at all". It shows even when its card is closed. */
export function thoughtsOfDeath(answer: string): string {
  return `PHQ-9, thoughts of being better off dead or self-harm: ${answer}.`
}

export const LOWER_IS_BETTER = "Lower is better."
export const HIGHER_IS_BETTER = "Higher is better."

/** The BTP or the ASSIST: when it came in. Without one, any scores are the last time's. */
export function completedOn(on: string | null): string {
  return on ? `Completed ${on}` : "Not received"
}

/** How the targets moved: "1 up · 1 the same". */
export function targetsMoved(targets: readonly { last: number | null; now: number | null }[]): string {
  const moved = { up: 0, same: 0, down: 0 }
  for (const { last, now } of targets) {
    if (last == null || now == null) continue
    moved[now > last ? "up" : now < last ? "down" : "same"] += 1
  }
  return [
    moved.up ? `${moved.up} up` : "",
    moved.same ? `${moved.same} the same` : "",
    moved.down ? `${moved.down} down` : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

export function noTargetsThisSession(): string {
  return "No behavioural target results for this session"
}

export function previewDidNotLoad(): string {
  return "Couldn\u2019t load the preview."
}

export function notPlaced(): string {
  return "Not placed"
}

export function requestNeverReachedServer(): string {
  return "Request never reached the server \u2014 check your connection and try again."
}

export function reloadAndTryAgain(what: string): string {
  return sentence(`${what.trim()}. Reload the page and try again`)
}

export function questionnaireOptedOut(): string {
  return "Not sent — this client has opted out of pre-session questionnaires."
}

export function questionnaireNoEmail(): string {
  return "Not sent — this client has no email address on file."
}

export function emailNotSent(): string {
  return "The email wasn't sent. Try again, or download the PDF and send it yourself."
}

export function draftSavedAt(time: string): string {
  return `Saved ${time}`
}

export function automationsRan(reminders: number, batteries: number, errors: string[]): string {
  const extra = errors.length > 0 ? ` Errors: ${errors.join(" ")}` : ""
  return `Reminders sent: ${reminders}. Batteries sent: ${batteries}.${extra}`
}

export function answersChangedReload(): string {
  return "The client's answers waiting in this section have changed. Reload the page and try again."
}

export function selfReportChangedReload(): string {
  return "The client's self-report has changed since this page loaded. Reload the page and try again."
}

export function pdfCouldNotBeMade(): string {
  return "The PDF couldn't be made. Please try again."
}

export function finaliseFirst(name: string): string {
  return `Finalise this ${name} first. A draft can be previewed, but not sent or downloaded.`
}

export function alreadyFinalised(name: string): string {
  return `This ${name} has been finalised.`
}

export function savesAsDraft(versionNumber: number): string {
  return `Saves as a draft. Version ${versionNumber} stays in use until you finalise it.`
}

export function documentStillCurrent(name: string, versionNumber: number): string {
  return `Version ${versionNumber} is still the current ${name} until you finalise this draft.`
}

export function documentDraftInProgress(): string {
  return "A newer version is being written. This one stays in use until it's finalised."
}

export function documentReplaced(date: string | null): string {
  return date ? `This version was replaced on ${date}.` : "This version has been replaced."
}

export function documentUpdateNeeded(): string {
  return "Changed since this was finalised"
}

export function savedWhileFinalising(): string {
  return "This has changed since the preview opened. Check it again, then finalise it."
}

/** Two tabs or two devices on the same draft: the older one never wins. */
export function changedSinceOpened(name: string): string {
  return `This ${name} was saved somewhere else after you opened it here. Copy anything you need, then open it again.`
}

export function cannotMarkCancelledNoShow(): string {
  return "Cannot mark a cancelled appointment as no-show."
}

export function dateCannotBeFuture(): string {
  return "The date can't be in the future."
}

export function namesRequired(): string {
  return "First name and last name are required."
}

export function nameOrTypeRequired(): string {
  return "Enter a name or choose a type before saving."
}

export function checkFieldsAbove(): string {
  return "Check the fields above."
}

export function endBeforeStart(): string {
  return "The end can't be before the start."
}

export function describeParentsRelationship(): string {
  return "Describe the parents' relationship."
}

export function givenNameAndRelationshipRequired(): string {
  return "Given name and relationship are required."
}

export function uploadFailed(): string {
  return "Upload failed"
}

export function noSessionNotePdfs(): string {
  return "No session note PDFs to export"
}

export function sessionNotePdfsReady(count: number): string {
  return `${count} PDF${count !== 1 ? "s" : ""} ready — links expire in 5 minutes`
}

/** LS-7: how much of a long list is on the page. */
export const showing = (shown: number, total: number) => `Showing ${shown} of ${total}`
