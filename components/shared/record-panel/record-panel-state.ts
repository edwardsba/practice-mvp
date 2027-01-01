/**
 * Pure step logic for the shared record panel (PN-2).
 * No React, no database — record-panel.selftest.ts drives this reducer.
 * SidePanel asks before anything typed is lost; by the time an event arrives, leaving is agreed.
 */

export type RecordStep = "choose" | "form" | "details"

export type RecordPanelMode = "choose" | "add" | "view" | "edit"

export type RecordDetailsFlags = {
  promptPreSession?: boolean
  offerWelcome?: boolean
}

export type RecordPanelProcessState = {
  open: boolean
  mode: RecordPanelMode
  step: RecordStep
  recordId: string | null
  /** Id waiting for onChosen, after a pick or after a new record is saved. */
  pendingChosenId: string | null
  /** Flags passed from Save through to the details step. */
  detailsFlags: RecordDetailsFlags | null
}

export type RecordPanelEvent =
  | { type: "pick-candidate"; id: string }
  | { type: "chosen-result"; accepted: boolean }
  | { type: "add-new" }
  | { type: "edit" }
  | { type: "save"; id: string; details?: RecordDetailsFlags }
  | { type: "leave" }
  | { type: "close" }

export function initialRecordPanelState(
  mode: RecordPanelMode,
  recordId?: string
): RecordPanelProcessState {
  return {
    open: true,
    mode,
    step: mode === "choose" ? "choose" : mode === "view" ? "details" : "form",
    recordId: mode === "view" || mode === "edit" ? (recordId ?? null) : null,
    pendingChosenId: null,
    detailsFlags: null,
  }
}

export function reduceRecordPanel(
  state: RecordPanelProcessState,
  event: RecordPanelEvent
): RecordPanelProcessState {
  if (!state.open) return state

  switch (event.type) {
    case "pick-candidate":
      if (state.step !== "choose" || state.pendingChosenId) return state
      return { ...state, pendingChosenId: event.id }

    case "chosen-result":
      if (!state.pendingChosenId) return state
      return event.accepted
        ? { ...state, open: false, pendingChosenId: null }
        : { ...state, pendingChosenId: null }

    case "add-new":
      if (state.step !== "choose" || state.pendingChosenId) return state
      return { ...state, step: "form", recordId: null }

    case "edit":
      if (state.step !== "details" || !state.recordId) return state
      return { ...state, step: "form" }

    case "save":
      if (state.step !== "form") return state
      // Adding someone while choosing chooses them. If that is refused, the list is there.
      if (state.mode === "choose") {
        return { ...state, step: "choose", pendingChosenId: event.id }
      }
      // Opened over the record's own page, which shows the change. It stays only to ask something.
      if (state.mode === "edit" && !event.details) return { ...state, open: false }
      return {
        ...state,
        step: "details",
        recordId: event.id,
        detailsFlags: event.details ?? null,
      }

    // Back, ×, Cancel, Escape or a tap outside: one step back, to where the form was opened from.
    // A choice being saved finishes first.
    case "leave": {
      if (state.pendingChosenId) return state
      const back = stepBehind(state)
      return back ? { ...state, step: back } : { ...state, open: false }
    }

    case "close":
      return { ...state, open: false, pendingChosenId: null }

    default:
      return state
  }
}

/** What is behind the form: the list it was added from, or the details Edit was tapped on. Nothing when a page opened it. */
export function stepBehind(state: RecordPanelProcessState): "choose" | "details" | null {
  if (state.step !== "form") return null
  if (state.mode === "choose") return "choose"
  return state.mode !== "edit" && state.recordId ? "details" : null
}

/** True when the form should load once. */
export function shouldLoadForm(state: RecordPanelProcessState): boolean {
  return state.open && state.step === "form"
}

/**
 * After a record is deleted: notify the opener when it asked to handle that,
 * otherwise close the panel as usual.
 */
export function applyRecordDeleted(
  id: string,
  onDeleted: ((id: string) => void) | undefined,
  close: () => void
) {
  if (onDeleted) {
    onDeleted(id)
    return
  }
  close()
}
