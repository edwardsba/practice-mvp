/**
 * Pure step logic for the shared record panel (PN-2).
 * No React, no database — record-panel.selftest.ts drives this reducer.
 */

export type RecordStep = "choose" | "form" | "details"

export type RecordPanelMode = "choose" | "add" | "view" | "edit"

export type RecordDetailsFlags = {
  promptPreSession?: boolean
  offerWelcome?: boolean
}

export type RecordPanelLevel = {
  recordType: string
  step: RecordStep
  recordId: string | null
  recordTitle: string | null
  dirty: boolean
  firstName?: string
  preferredName?: string | null
  lastName?: string
}

export type DiscardThen = "close" | "choose" | "details"

export type RecordPanelProcessState = {
  open: boolean
  mode: RecordPanelMode
  primary: RecordPanelLevel
  secondary: RecordPanelLevel | null
  discardOpen: boolean
  discardLevel: 1 | 2 | null
  discardThen: DiscardThen | null
  /** Set when the second panel's details are closed after Save. */
  relatedApplied: {
    id: string
    label: string
    firstName?: string
    preferredName?: string | null
    lastName?: string
  } | null
  /** True after a related request from the second panel was refused. */
  relatedRefused: boolean
  /** Id waiting for onChosen after pick or after closing saved details. */
  pendingChosenId: string | null
  /** Flags passed from Save through to the details step. */
  detailsFlags: RecordDetailsFlags | null
}

export type RecordPanelEvent =
  | { type: "open-choose"; recordType: string }
  | { type: "open-add"; recordType: string }
  | { type: "open-view"; recordType: string; id: string }
  | { type: "open-edit"; recordType: string; id: string }
  | { type: "pick-candidate"; id: string }
  | { type: "chosen-result"; accepted: boolean }
  | { type: "add-new" }
  | { type: "edit" }
  | { type: "save"; id: string; title: string; details?: RecordDetailsFlags }
  | { type: "close-details" }
  | { type: "cancel-form" }
  | { type: "request-close" }
  | { type: "set-dirty"; dirty: boolean; level?: 1 | 2 }
  | { type: "confirm-discard" }
  | { type: "cancel-discard" }
  | { type: "open-related"; recordType: string }
  | {
      type: "related-save"
      id: string
      title: string
      firstName?: string
      preferredName?: string | null
      lastName?: string
    }
  | { type: "close-related-details" }
  | { type: "dismiss-related" }
  | { type: "refresh-form-load" }

function emptyLevel(
  recordType: string,
  step: RecordStep,
  recordId: string | null = null
): RecordPanelLevel {
  return {
    recordType,
    step,
    recordId,
    recordTitle: null,
    dirty: false,
  }
}

export function initialRecordPanelState(
  recordType: string,
  mode: RecordPanelMode,
  recordId?: string
): RecordPanelProcessState {
  const step: RecordStep =
    mode === "choose" ? "choose" : mode === "view" ? "details" : "form"
  return {
    open: true,
    mode,
    primary: emptyLevel(
      recordType,
      step,
      mode === "view" || mode === "edit" ? (recordId ?? null) : null
    ),
    secondary: null,
    discardOpen: false,
    discardLevel: null,
    discardThen: null,
    relatedApplied: null,
    relatedRefused: false,
    pendingChosenId: null,
    detailsFlags: null,
  }
}

function closeAll(state: RecordPanelProcessState): RecordPanelProcessState {
  return {
    ...state,
    open: false,
    secondary: null,
    discardOpen: false,
    discardLevel: null,
    discardThen: null,
    pendingChosenId: null,
    detailsFlags: null,
    primary: { ...state.primary, dirty: false },
  }
}

function askDiscard(
  state: RecordPanelProcessState,
  level: 1 | 2,
  then: DiscardThen
): RecordPanelProcessState {
  return {
    ...state,
    discardOpen: true,
    discardLevel: level,
    discardThen: then,
  }
}

function activeLevel(state: RecordPanelProcessState): {
  level: 1 | 2
  panel: RecordPanelLevel
} {
  if (state.secondary) return { level: 2, panel: state.secondary }
  return { level: 1, panel: state.primary }
}

function formCancelThen(state: RecordPanelProcessState): DiscardThen {
  if (state.mode === "choose" && !state.primary.recordId) return "choose"
  if (state.primary.recordId) return "details"
  return "close"
}

function returnToDetails(
  state: RecordPanelProcessState
): RecordPanelProcessState {
  return {
    ...state,
    primary: {
      ...state.primary,
      step: "details",
      dirty: false,
    },
  }
}

function applyDiscard(state: RecordPanelProcessState): RecordPanelProcessState {
  const level = state.discardLevel
  const then = state.discardThen
  const cleared: RecordPanelProcessState = {
    ...state,
    discardOpen: false,
    discardLevel: null,
    discardThen: null,
  }
  if (level === 2) {
    return { ...cleared, secondary: null }
  }
  if (then === "choose") {
    return {
      ...cleared,
      primary: {
        ...cleared.primary,
        step: "choose",
        recordId: null,
        recordTitle: null,
        dirty: false,
      },
    }
  }
  if (then === "details") {
    return returnToDetails(cleared)
  }
  return closeAll(cleared)
}

export function reduceRecordPanel(
  state: RecordPanelProcessState,
  event: RecordPanelEvent
): RecordPanelProcessState {
  if (
    !state.open &&
    event.type !== "open-choose" &&
    event.type !== "open-add" &&
    event.type !== "open-view" &&
    event.type !== "open-edit"
  ) {
    return state
  }

  switch (event.type) {
    case "open-choose":
      return initialRecordPanelState(event.recordType, "choose")
    case "open-add":
      return initialRecordPanelState(event.recordType, "add")
    case "open-view":
      return initialRecordPanelState(event.recordType, "view", event.id)
    case "open-edit":
      return initialRecordPanelState(event.recordType, "edit", event.id)

    case "pick-candidate":
      if (state.primary.step !== "choose" || state.secondary) return state
      return { ...state, pendingChosenId: event.id }

    case "close-details": {
      if (state.secondary) {
        return reduceRecordPanel(state, { type: "close-related-details" })
      }
      if (state.primary.step !== "details" || !state.primary.recordId) {
        return state
      }
      if (state.mode === "choose") {
        return { ...state, pendingChosenId: state.primary.recordId }
      }
      return closeAll(state)
    }

    case "chosen-result":
      if (!state.pendingChosenId) return state
      if (event.accepted) return closeAll(state)
      return { ...state, pendingChosenId: null }

    case "add-new":
      if (state.primary.step !== "choose" || state.secondary) return state
      return {
        ...state,
        primary: emptyLevel(state.primary.recordType, "form"),
      }

    case "edit":
      if (state.primary.step !== "details" || !state.primary.recordId) {
        return state
      }
      if (state.secondary) return state
      return {
        ...state,
        primary: {
          ...state.primary,
          step: "form",
          dirty: false,
        },
      }

    case "save": {
      if (state.secondary) {
        return reduceRecordPanel(state, {
          type: "related-save",
          id: event.id,
          title: event.title,
        })
      }
      if (state.primary.step !== "form") return state
      return {
        ...state,
        detailsFlags: event.details ?? null,
        primary: {
          ...state.primary,
          step: "details",
          recordId: event.id,
          recordTitle: event.title,
          dirty: false,
        },
      }
    }

    case "cancel-form": {
      if (state.secondary) {
        if (state.secondary.step !== "form") return state
        if (state.secondary.dirty) return askDiscard(state, 2, "close")
        return { ...state, secondary: null }
      }
      if (state.primary.step !== "form") return state
      const then = formCancelThen(state)
      if (state.primary.dirty) {
        return askDiscard(state, 1, then)
      }
      if (then === "choose") {
        return {
          ...state,
          primary: emptyLevel(state.primary.recordType, "choose"),
        }
      }
      if (then === "details") {
        return returnToDetails(state)
      }
      return closeAll(state)
    }

    case "request-close": {
      const { level, panel } = activeLevel(state)
      if (level === 2 && panel.step === "details") {
        return reduceRecordPanel(state, { type: "close-related-details" })
      }
      if (level === 1 && panel.step === "details") {
        return reduceRecordPanel(state, { type: "close-details" })
      }
      if (panel.step === "form" && panel.dirty) {
        return askDiscard(state, level, "close")
      }
      if (level === 2) return { ...state, secondary: null }
      return closeAll(state)
    }

    case "set-dirty": {
      const level = event.level ?? (state.secondary ? 2 : 1)
      if (level === 2 && state.secondary) {
        if (state.secondary.dirty === event.dirty) return state
        return {
          ...state,
          secondary: { ...state.secondary, dirty: event.dirty },
        }
      }
      if (state.primary.dirty === event.dirty) return state
      return {
        ...state,
        primary: { ...state.primary, dirty: event.dirty },
      }
    }

    case "refresh-form-load":
      // A page refresh may re-run form loading. Saved details stay on details.
      return state

    case "confirm-discard":
      if (!state.discardOpen) return state
      return applyDiscard(state)

    case "cancel-discard":
      return {
        ...state,
        discardOpen: false,
        discardLevel: null,
        discardThen: null,
      }

    case "open-related": {
      if (state.secondary) {
        return { ...state, relatedRefused: true }
      }
      if (state.primary.step !== "form") return state
      return {
        ...state,
        relatedRefused: false,
        secondary: emptyLevel(event.recordType, "form"),
      }
    }

    case "related-save":
      if (!state.secondary || state.secondary.step !== "form") return state
      return {
        ...state,
        secondary: {
          ...state.secondary,
          step: "details",
          recordId: event.id,
          recordTitle: event.title,
          dirty: false,
          firstName: event.firstName,
          preferredName: event.preferredName,
          lastName: event.lastName,
        },
      }

    case "close-related-details": {
      if (!state.secondary || state.secondary.step !== "details") return state
      if (!state.secondary.recordId) return { ...state, secondary: null }
      return {
        ...state,
        secondary: null,
        relatedApplied: {
          id: state.secondary.recordId,
          label: state.secondary.recordTitle ?? "",
          ...(state.secondary.firstName !== undefined
            ? {
                firstName: state.secondary.firstName,
                preferredName: state.secondary.preferredName ?? null,
                lastName: state.secondary.lastName ?? "",
              }
            : {}),
        },
      }
    }

    case "dismiss-related":
      if (!state.secondary) return state
      if (state.secondary.step === "form" && state.secondary.dirty) {
        return askDiscard(state, 2, "close")
      }
      if (state.secondary.step === "details") {
        return reduceRecordPanel(state, { type: "close-related-details" })
      }
      return { ...state, secondary: null }

    default:
      return state
  }
}

/** True when that level is on the form step and should load the form once. */
export function shouldLoadPrimaryForm(state: RecordPanelProcessState): boolean {
  return state.open && state.primary.step === "form"
}

export function shouldLoadRelatedForm(state: RecordPanelProcessState): boolean {
  return state.open && state.secondary?.step === "form"
}

/** Discard wording source title for the level that would lose changes (PN-5). */
export function discardTargetStep(
  state: RecordPanelProcessState
): RecordPanelLevel | null {
  if (!state.discardOpen) return null
  if (state.discardLevel === 2) return state.secondary
  return state.primary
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
