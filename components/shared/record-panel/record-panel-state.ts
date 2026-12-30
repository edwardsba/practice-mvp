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
  recordTitle: string | null
  dirty: boolean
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
  | { type: "save"; id: string; title: string; details?: RecordDetailsFlags }
  | { type: "leave" }
  | { type: "close" }
  | { type: "set-dirty"; dirty: boolean }

export function initialRecordPanelState(
  mode: RecordPanelMode,
  recordId?: string
): RecordPanelProcessState {
  return {
    open: true,
    mode,
    step: mode === "choose" ? "choose" : mode === "view" ? "details" : "form",
    recordId: mode === "view" || mode === "edit" ? (recordId ?? null) : null,
    recordTitle: null,
    dirty: false,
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
      return { ...state, step: "form", recordId: null, recordTitle: null, dirty: false }

    case "edit":
      if (state.step !== "details" || !state.recordId) return state
      return { ...state, step: "form", dirty: false }

    case "save":
      if (state.step !== "form") return state
      // Adding someone while choosing chooses them. If that is refused, the list is there.
      if (state.mode === "choose") {
        return { ...state, step: "choose", dirty: false, pendingChosenId: event.id }
      }
      return {
        ...state,
        step: "details",
        recordId: event.id,
        recordTitle: event.title,
        dirty: false,
        detailsFlags: event.details ?? null,
      }

    // Back, ×, Cancel, Escape or a tap outside: one step back, or out.
    case "leave":
      if (state.step === "form" && state.mode === "choose") {
        return { ...state, step: "choose", dirty: false }
      }
      if (state.step === "form" && state.recordId) {
        return { ...state, step: "details", dirty: false }
      }
      return { ...state, open: false, dirty: false, pendingChosenId: null }

    case "close":
      return { ...state, open: false, dirty: false, pendingChosenId: null }

    case "set-dirty":
      return state.dirty === event.dirty ? state : { ...state, dirty: event.dirty }

    default:
      return state
  }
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
