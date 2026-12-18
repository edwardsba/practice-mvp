"use client"

/**
 * Shared record panel process (PN-2): choose, form, details, and one nested panel.
 */

import { useEffect, useReducer, useRef, useState, type ReactNode } from "react"

import {
  reduceRecordPanel,
  initialRecordPanelState,
  type RecordPanelEvent,
} from "@/components/shared/record-panel/record-panel-state"
import {
  recordTypeEntry,
  type RecordTypeId,
} from "@/components/shared/record-panel/record-types"
import { SidePanel } from "@/components/shared/side-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"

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
  onChosen: (id: string) => boolean | Promise<boolean>
  onClose: () => void
  error?: string | null
}

export type RecordPanelChooseProps = SharedProps & {
  mode: "choose"
  title: string
  search: (query: string) => Promise<RecordPanelCandidate[]>
  extra?: ReactNode
  /** Return an error string to stay on the choosing step (e.g. insurer kind). */
  beforeAdd?: () => string | null
}

export type RecordPanelAddProps = SharedProps & {
  mode: "add"
}

export type RecordPanelProps = RecordPanelChooseProps | RecordPanelAddProps

function PanelBody({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
}

async function resolvePrefill(prefill: RecordPanelPrefill | undefined) {
  if (typeof prefill === "function") {
    return (prefill as () => unknown | Promise<unknown>)()
  }
  return prefill ?? null
}

export function RecordPanel(props: RecordPanelProps) {
  const { open, practiceId, recordType, onChosen, onClose } = props
  const [state, dispatch] = useReducer(
    (
      current: ReturnType<typeof initialRecordPanelState>,
      event: RecordPanelEvent
    ) => reduceRecordPanel(current, event),
    undefined,
    () =>
      initialRecordPanelState(
        recordType,
        props.mode === "choose" ? "choose" : "add"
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
  const onChosenRef = useRef(onChosen)

  useEffect(() => {
    onChosenRef.current = onChosen
  }, [onChosen])

  const entry = recordTypeEntry(recordType)
  const relatedType = entry.relatedType
  const relatedEntry = relatedType ? recordTypeEntry(relatedType) : null
  const search = props.mode === "choose" ? props.search : null
  const prefill = props.prefill
  const relatedPrefill = props.relatedPrefill

  useEffect(() => {
    if (!open || !search || state.primary.step !== "choose") return
    const gen = ++searchGen.current
    void search(query).then((rows) => {
      if (searchGen.current === gen) setCandidates(rows)
    })
  }, [open, search, query, state.primary.step])

  useEffect(() => {
    if (!open || state.primary.step !== "form") return
    let cancelled = false
    void Promise.all([
      resolvePrefill(prefill),
      entry.loadFormContext(practiceId),
    ]).then(([nextPrefill, context]) => {
      if (cancelled) return
      setFormLoad({ prefill: nextPrefill, context })
    })
    return () => {
      cancelled = true
    }
  }, [open, state.primary.step, practiceId, entry, prefill])

  useEffect(() => {
    if (!open || !state.secondary || state.secondary.step !== "form") return
    if (!relatedEntry) return
    let cancelled = false
    void relatedEntry.loadFormContext(practiceId).then((context) => {
      if (cancelled) return
      setRelatedFormLoad({
        prefill: relatedPrefill ?? null,
        context,
      })
    })
    return () => {
      cancelled = true
    }
  }, [open, state.secondary, practiceId, relatedEntry, relatedPrefill])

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
    if (!state.open) onClose()
  }, [open, state.open, onClose])

  useEffect(() => {
    const id = state.pendingChosenId
    if (!id || chosenLock.current) return
    chosenLock.current = true
    void Promise.resolve(onChosenRef.current(id))
      .then((accepted) => {
        dispatch({ type: "chosen-result", accepted })
      })
      .catch((caught: unknown) => {
        dispatch({ type: "chosen-result", accepted: false })
        setLocalError(
          caught instanceof Error ? caught.message : "Couldn't save. Try again."
        )
      })
      .finally(() => {
        chosenLock.current = false
      })
  }, [state.pendingChosenId])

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
    if (state.primary.step === "form") return entry.addTitle
    return state.primary.recordTitle ?? entry.addTitle
  }

  function relatedTitle(): string {
    if (!relatedEntry || !state.secondary) return ""
    if (state.secondary.step === "form") return relatedEntry.addTitle
    return state.secondary.recordTitle ?? relatedEntry.addTitle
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
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="min-h-11"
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
                onSaved: (saved) => {
                  dispatch({
                    type: "save",
                    id: saved.id,
                    title: saved.title,
                  })
                },
                onCancel: () => dispatch({ type: "cancel-form" }),
                onDirtyChange: (dirty) =>
                  dispatch({ type: "set-dirty", dirty, level: 1 }),
                onCreateRelated: relatedType
                  ? () => {
                      setRelatedFormLoad(null)
                      dispatch({
                        type: "open-related",
                        recordType: relatedType,
                      })
                    }
                  : undefined,
                relatedChoice,
              })
            ) : (
              <p className="text-sm text-muted-foreground">Loading…</p>
            )
          ) : null}

          {state.primary.step === "details" ? (
            <div className="space-y-3">
              {primaryDetails ? (
                entry.renderDetails(primaryDetails)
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
          onDismiss={() => dispatch({ type: "dismiss-related" })}
        >
          {state.secondary.step === "form" ? (
            relatedFormLoad ? (
              relatedEntry.renderForm({
                practiceId,
                prefill: relatedFormLoad.prefill,
                formContext: relatedFormLoad.context,
                onSaved: (saved) => {
                  dispatch({
                    type: "related-save",
                    id: saved.id,
                    title: saved.title,
                  })
                },
                onCancel: () => dispatch({ type: "dismiss-related" }),
                onDirtyChange: (dirty) =>
                  dispatch({ type: "set-dirty", dirty, level: 2 }),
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
