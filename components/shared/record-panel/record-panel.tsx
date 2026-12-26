"use client"

/**
 * Shared record panel process (PN-2): choose, form, details, and one nested panel.
 */

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react"

import {
  reduceRecordPanel,
  initialRecordPanelState,
  shouldLoadPrimaryForm,
  shouldLoadRelatedForm,
  applyRecordDeleted,
  type RecordDetailsFlags,
  type RecordPanelEvent,
  type RecordPanelMode,
} from "@/components/shared/record-panel/record-panel-state"
import { RECORD_TYPE_META } from "@/components/shared/record-panel/record-type-meta"
import {
  recordTypeEntry,
  type RecordTypeId,
} from "@/components/shared/record-panel/record-types"
import { SidePanel } from "@/components/shared/side-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { SearchField } from "@/components/shared/fields"
import { messageForUser } from "@/lib/ui/user-message"

export type RecordPanelCandidate = {
  id: string
  label: string
  bestMatch: boolean
}

export type RecordPanelPrefill = unknown | (() => unknown | Promise<unknown>)

type SharedProps = {
  open: boolean
  practiceId: string
  recordType: RecordTypeId
  prefill?: RecordPanelPrefill
  relatedPrefill?: unknown
  onChosen?: (id: string) => boolean | Promise<boolean>
  onClose: () => void
  onDeleted?: (id: string) => void
  error?: string | null
}

export type RecordPanelChooseProps = SharedProps & {
  mode: "choose"
  title: string
  search: (query: string) => Promise<RecordPanelCandidate[]>
  extra?: ReactNode
  /** Return an error string to stay on the choosing step (e.g. insurer kind). */
  beforeAdd?: () => string | null
  onChosen: (id: string) => boolean | Promise<boolean>
}

export type RecordPanelAddProps = SharedProps & {
  mode: "add"
}

export type RecordPanelViewProps = SharedProps & {
  mode: "view"
  id: string
}

export type RecordPanelEditProps = SharedProps & {
  mode: "edit"
  id: string
}

export type RecordPanelProps =
  | RecordPanelChooseProps
  | RecordPanelAddProps
  | RecordPanelViewProps
  | RecordPanelEditProps

function PanelBody({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
}

async function resolvePrefill(prefill: RecordPanelPrefill | undefined) {
  if (typeof prefill === "function") {
    return (prefill as () => unknown | Promise<unknown>)()
  }
  return prefill ?? null
}

function openingId(props: RecordPanelProps): string | undefined {
  if (props.mode === "view" || props.mode === "edit") return props.id
  return undefined
}

export function RecordPanel(props: RecordPanelProps) {
  const { open, practiceId, recordType, onClose } = props
  const [state, dispatch] = useReducer(
    (
      current: ReturnType<typeof initialRecordPanelState>,
      event: RecordPanelEvent
    ) => reduceRecordPanel(current, event),
    undefined,
    () =>
      initialRecordPanelState(
        recordType,
        props.mode as RecordPanelMode,
        openingId(props)
      )
  )
  const [query, setQuery] = useState("")
  const [candidates, setCandidates] = useState<RecordPanelCandidate[]>([])
  const [localError, setLocalError] = useState<string | null>(null)
  const [formLoad, setFormLoad] = useState<{
    prefill: unknown
    context: unknown
  } | null>(null)
  const [relatedFormLoad, setRelatedFormLoad] = useState<{
    prefill: unknown
    context: unknown
  } | null>(null)
  const [primaryLoaded, setPrimaryLoaded] = useState<{
    id: string
    data: unknown
  } | null>(null)
  const [relatedLoaded, setRelatedLoaded] = useState<{
    id: string
    data: unknown
  } | null>(null)
  const searchGen = useRef(0)
  const chosenLock = useRef(false)
  const onChosenRef = useRef(props.onChosen)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onChosenRef.current = props.onChosen
    onCloseRef.current = onClose
  }, [props.onChosen, onClose])

  const entry = recordTypeEntry(recordType)
  const relatedType = entry.relatedType
  const relatedEntry = relatedType ? recordTypeEntry(relatedType) : null
  const search = props.mode === "choose" ? props.search : null
  const prefillRef = useRef(props.prefill)
  const relatedPrefillRef = useRef(props.relatedPrefill)
  const primaryFormOpen = shouldLoadPrimaryForm(state)
  const relatedFormOpen = shouldLoadRelatedForm(state)
  const editingId = state.primary.recordId

  useEffect(() => {
    prefillRef.current = props.prefill
    relatedPrefillRef.current = props.relatedPrefill
  }, [props.prefill, props.relatedPrefill])

  useEffect(() => {
    if (!open || !search || state.primary.step !== "choose") return
    const gen = ++searchGen.current
    void search(query).then((rows) => {
      if (searchGen.current === gen) setCandidates(rows)
    })
  }, [open, search, query, state.primary.step])

  useEffect(() => {
    if (!primaryFormOpen) return
    let cancelled = false
    void Promise.all([
      resolvePrefill(prefillRef.current),
      entry.loadFormContext(practiceId),
      editingId ? entry.load(editingId) : Promise.resolve(null),
    ]).then(([nextPrefill, context, loaded]) => {
      if (cancelled) return
      const appointmentLoaded =
        recordType === "appointment" && loaded && typeof loaded === "object"
          ? (loaded as { appointment?: unknown }).appointment
          : null
      setFormLoad({
        prefill: nextPrefill,
        context:
          appointmentLoaded && context && typeof context === "object"
            ? { ...(context as object), appointment: appointmentLoaded }
            : context,
      })
    })
    return () => {
      cancelled = true
    }
  }, [primaryFormOpen, practiceId, entry, editingId, recordType])

  useEffect(() => {
    if (!relatedFormOpen || !relatedEntry) return
    let cancelled = false
    void relatedEntry.loadFormContext(practiceId).then((context) => {
      if (cancelled) return
      setRelatedFormLoad({
        prefill: relatedPrefillRef.current ?? null,
        context,
      })
    })
    return () => {
      cancelled = true
    }
  }, [relatedFormOpen, practiceId, relatedEntry])

  useEffect(() => {
    if (!open || state.primary.step !== "details" || !state.primary.recordId) {
      return
    }
    const id = state.primary.recordId
    let cancelled = false
    void entry.load(id).then((data) => {
      if (!cancelled) setPrimaryLoaded({ id, data })
    })
    return () => {
      cancelled = true
    }
  }, [open, state.primary.step, state.primary.recordId, entry])

  useEffect(() => {
    if (
      !open ||
      !state.secondary ||
      state.secondary.step !== "details" ||
      !state.secondary.recordId ||
      !relatedEntry
    ) {
      return
    }
    const id = state.secondary.recordId
    let cancelled = false
    void relatedEntry.load(id).then((data) => {
      if (!cancelled) setRelatedLoaded({ id, data })
    })
    return () => {
      cancelled = true
    }
  }, [open, state.secondary, relatedEntry])

  useEffect(() => {
    if (!open) return
    if (!state.open) onCloseRef.current()
  }, [open, state.open])

  useEffect(() => {
    const id = state.pendingChosenId
    if (!id || chosenLock.current) return
    const onChosen = onChosenRef.current
    if (!onChosen) {
      dispatch({ type: "chosen-result", accepted: true })
      return
    }
    chosenLock.current = true
    void Promise.resolve(onChosen(id))
      .then((accepted) => {
        dispatch({ type: "chosen-result", accepted })
      })
      .catch((caught: unknown) => {
        dispatch({ type: "chosen-result", accepted: false })
        setLocalError(
          messageForUser(caught, "Couldn't save. Try again.")
        )
      })
      .finally(() => {
        chosenLock.current = false
      })
  }, [state.pendingChosenId])

  const markPrimaryDirty = useCallback((dirty: boolean) => {
    dispatch({ type: "set-dirty", dirty, level: 1 })
  }, [])
  const markRelatedDirty = useCallback((dirty: boolean) => {
    dispatch({ type: "set-dirty", dirty, level: 2 })
  }, [])
  const cancelPrimaryForm = useCallback(() => {
    dispatch({ type: "cancel-form" })
  }, [])
  const dismissRelated = useCallback(() => {
    dispatch({ type: "dismiss-related" })
  }, [])
  const savePrimary = useCallback(
    (saved: {
      id: string
      title: string
      details?: RecordDetailsFlags
      firstName?: string
      preferredName?: string | null
      lastName?: string
    }) => {
      dispatch({
        type: "save",
        id: saved.id,
        title: saved.title,
        details: saved.details,
      })
    },
    []
  )
  const saveRelated = useCallback(
    (saved: {
      id: string
      title: string
      firstName?: string
      preferredName?: string | null
      lastName?: string
    }) => {
      dispatch({
        type: "related-save",
        id: saved.id,
        title: saved.title,
        firstName: saved.firstName,
        preferredName: saved.preferredName,
        lastName: saved.lastName,
      })
    },
    []
  )
  const openRelated = useCallback(() => {
    if (!relatedType) return
    setRelatedFormLoad(null)
    dispatch({ type: "open-related", recordType: relatedType })
  }, [relatedType])
  const startEdit = useCallback(() => {
    setFormLoad(null)
    dispatch({ type: "edit" })
  }, [])
  const closeAfterDelete = useCallback(() => {
    const deletedId = state.primary.recordId
    if (!deletedId) {
      dispatch({ type: "request-close" })
      return
    }
    applyRecordDeleted(deletedId, props.onDeleted, () => {
      dispatch({ type: "request-close" })
    })
  }, [props.onDeleted, state.primary.recordId])

  if (!open) return null

  const shownError = localError ?? props.error ?? null
  const discardLevel = state.discardLevel === 2 ? relatedEntry : entry
  const discardCopy = (discardLevel ?? entry).discardCopy()
  const relatedChoice = state.relatedApplied
  const primaryDetails =
    state.primary.recordId && primaryLoaded?.id === state.primary.recordId
      ? primaryLoaded.data
      : null
  const relatedDetails =
    state.secondary?.recordId && relatedLoaded?.id === state.secondary.recordId
      ? relatedLoaded.data
      : null
  const detailsTitle =
    primaryDetails && entry.titleOf(primaryDetails)
      ? entry.titleOf(primaryDetails)
      : state.primary.recordTitle
  const relatedDetailsTitle =
    relatedDetails && relatedEntry
      ? relatedEntry.titleOf(relatedDetails)
      : state.secondary?.recordTitle

  function startAdd() {
    if (props.mode === "choose" && props.beforeAdd) {
      const blocked = props.beforeAdd()
      if (blocked) {
        setLocalError(blocked)
        return
      }
    }
    setLocalError(null)
    setFormLoad(null)
    dispatch({ type: "add-new" })
  }

  function primaryTitle(): string {
    if (state.primary.step === "choose" && props.mode === "choose") {
      return props.title
    }
    if (state.primary.step === "form") {
      return state.primary.recordId
        ? RECORD_TYPE_META[recordType].editTitle
        : entry.addTitle
    }
    return detailsTitle ?? entry.addTitle
  }

  function relatedTitle(): string {
    if (!relatedEntry || !state.secondary) return ""
    if (state.secondary.step === "form") return relatedEntry.addTitle
    return relatedDetailsTitle ?? relatedEntry.addTitle
  }

  return (
    <>
      <SidePanel
        title={primaryTitle()}
        dirty={false}
        onDismiss={() => dispatch({ type: "request-close" })}
      >
        <PanelBody>
          {state.primary.step === "choose" && props.mode === "choose" ? (
            <div className="space-y-3">
              {props.extra}
              <SearchField
                id="record_panel_search"
                label="Search"
                hideLabel
                value={query}
                onChange={setQuery}
                placeholder="Search"
              />
              <ul className="space-y-2">
                {candidates.map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between rounded-md border px-3 text-left text-sm"
                      disabled={state.pendingChosenId != null}
                      onClick={() =>
                        dispatch({
                          type: "pick-candidate",
                          id: candidate.id,
                        })
                      }
                    >
                      <span>{candidate.label}</span>
                      {candidate.bestMatch ? (
                        <span className="text-xs text-muted-foreground">
                          Best match
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
                disabled={state.pendingChosenId != null}
                onClick={() => startAdd()}
              >
                {entry.addNewLabel}
              </button>
              {shownError ? (
                <p className="text-sm text-destructive" role="alert">
                  {shownError}
                </p>
              ) : null}
            </div>
          ) : null}

          {state.primary.step === "form" ? (
            formLoad ? (
              entry.renderForm({
                practiceId,
                prefill: formLoad.prefill,
                formContext: formLoad.context,
                recordId: state.primary.recordId,
                onSaved: savePrimary,
                onCancel: cancelPrimaryForm,
                onDirtyChange: markPrimaryDirty,
                onCreateRelated: relatedType ? openRelated : undefined,
                relatedChoice,
                onDeleted: closeAfterDelete,
              })
            ) : (
              <p className="text-sm text-muted-foreground">Loading…</p>
            )
          ) : null}

          {state.primary.step === "details" ? (
            <div className="space-y-3">
              {primaryDetails ? (
                entry.renderDetails(primaryDetails, {
                  onEdit: startEdit,
                  detailsFlags: state.detailsFlags,
                })
              ) : (
                <p className="text-sm text-muted-foreground">Loading…</p>
              )}
              {shownError ? (
                <p className="text-sm text-destructive" role="alert">
                  {shownError}
                </p>
              ) : null}
            </div>
          ) : null}
        </PanelBody>
      </SidePanel>

      {state.secondary && relatedEntry ? (
        <SidePanel
          variant="section-form"
          title={relatedTitle()}
          dirty={false}
          onDismiss={dismissRelated}
        >
          {state.secondary.step === "form" ? (
            relatedFormLoad ? (
              relatedEntry.renderForm({
                practiceId,
                prefill: relatedFormLoad.prefill,
                formContext: relatedFormLoad.context,
                onSaved: saveRelated,
                onCancel: dismissRelated,
                onDirtyChange: markRelatedDirty,
                onCreateRelated: () =>
                  dispatch({
                    type: "open-related",
                    recordType: relatedEntry.relatedType ?? "organisation",
                  }),
              })
            ) : (
              <p className="text-sm text-muted-foreground">Loading…</p>
            )
          ) : relatedDetails ? (
            relatedEntry.renderDetails(relatedDetails)
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </SidePanel>
      ) : null}

      <ConfirmDialog
        open={state.discardOpen}
        onOpenChange={(next) => {
          if (!next) dispatch({ type: "cancel-discard" })
        }}
        title={discardCopy.title}
        description={discardCopy.description}
        confirmLabel={discardCopy.confirmLabel}
        cancelLabel={discardCopy.cancelLabel}
        onConfirm={() => dispatch({ type: "confirm-discard" })}
      />
    </>
  )
}
