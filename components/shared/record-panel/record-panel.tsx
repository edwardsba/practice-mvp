"use client"

/**
 * Shared record panel process (PN-2): choose, form and details, one step at a time.
 */

import { Check } from "lucide-react"
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"

import { ShownAgain } from "@/components/shared/leaving"
import { AddButton } from "@/components/shared/buttons"
import { SearchField } from "@/components/shared/fields"
import { EmptyLine, StatusLine } from "@/components/shared/messages"
import {
  applyRecordDeleted,
  initialRecordPanelState,
  reduceRecordPanel,
  shouldLoadForm,
  stepBehind,
  type RecordDetailsFlags,
} from "@/components/shared/record-panel/record-panel-state"
import {
  RecordFormChangesContext,
  type UnsavedCheck,
} from "@/components/shared/record-panel/record-form-changes"
import { recordTypeName, recordTypeTitle } from "@/components/shared/record-panel/record-type-meta"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import {
  recordTypeEntry,
  type RecordTypeEntry,
  type RecordTypeId,
} from "@/components/shared/record-panel/record-types"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import { panelPracticeId } from "@/lib/record-panels/load"
import { listPickerRows } from "@/lib/pickers/actions"
import {
  PICKER_SHOWN,
  matchesSearch,
  prefillFromSearch,
  type PickerRow,
  type PickerType,
} from "@/lib/pickers/search"
import { fieldPickerRowLook } from "@/lib/ui/field-look"
import { couldNot, emptyList, noneMatch, working } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"
import { SubHeading } from "@/components/shared/section-card/headings"
import { asTyped, type Title } from "@/lib/ui/title-words"

export type RecordPanelPrefill = unknown | (() => unknown | Promise<unknown>)

/** Who comes before everyone else in the list, in this order. */
export type PickerFirst = {
  ids: readonly string[]
  /** A heading over them. Everyone else then sits under "Everyone else". */
  title?: string
  /** Marked "Best match". Never chosen automatically. */
  bestId?: string | null
}

type SharedProps = {
  prefill?: RecordPanelPrefill
  onClose: () => void
  onDeleted?: (id: string) => void
  error?: string | null
  /** What focus goes back to. A phone doesn't focus a button that is tapped. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

export type RecordPanelChooseProps = SharedProps & {
  mode: "choose"
  recordType: PickerType
  title: string
  chosenId?: string
  first?: PickerFirst | (() => Promise<PickerFirst>)
  excludeIds?: readonly string[]
  /** A new record starts with this name when nothing was searched for. */
  newName?: string
  extra?: ReactNode
  /** Return an error string to stay on the choosing step (e.g. insurer kind). */
  beforeAdd?: () => string | null
  /** Return false, or throw, to stay on the list. `row` is null for someone just added. */
  onChosen: (id: string, row: PickerRow | null) => boolean | Promise<boolean>
}

export type RecordPanelRecordProps = SharedProps & {
  recordType: RecordTypeId
} & (
    | {
        mode: "add"
        /** Added from inside another form, which chooses it straight away: no details step. */
        onAdded?: (id: string) => void
      }
    | { mode: "view" | "edit"; id: string }
  )

export type RecordPanelProps = RecordPanelChooseProps | RecordPanelRecordProps

async function resolvePrefill(prefill: RecordPanelPrefill | undefined) {
  if (typeof prefill === "function") {
    return (prefill as () => unknown | Promise<unknown>)()
  }
  return prefill ?? null
}

type Choices = { practiceId: string; rows: PickerRow[]; first: PickerFirst }

const NOBODY_FIRST: PickerFirst = { ids: [] }

export function RecordPanel(props: RecordPanelProps) {
  const { recordType } = props
  const choosing = props.mode === "choose" ? props : null
  const [state, dispatch] = useReducer(reduceRecordPanel, undefined, () =>
    initialRecordPanelState(
      props.mode,
      props.mode === "view" || props.mode === "edit" ? props.id : undefined
    )
  )
  const [query, setQuery] = useState("")
  const [choices, setChoices] = useState<Choices | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [formLoad, setFormLoad] = useState<{
    practiceId: string
    prefill: unknown
    context: unknown
  } | null>(null)
  const [loaded, setLoaded] = useState<{ id: string; data: unknown } | null>(null)
  const chosenLock = useRef(false)
  const [asked, setAsked] = useState(0)
  const askAgain = useCallback(() => setAsked((count) => count + 1), [])

  const entry = recordTypeEntry(recordType)
  const formOpen = shouldLoadForm(state)
  const listPracticeId = choices?.practiceId ?? null
  const { step, recordId } = state

  const latest = useRef({ props, query, choices })
  useEffect(() => {
    latest.current = { props, query, choices }
  })

  // Asked for again each time the list is shown, so someone just added is in it.
  useEffect(() => {
    const now = latest.current.props
    if (step !== "choose" || now.mode !== "choose") return
    let cancelled = false
    void Promise.all([
      listPickerRows(now.recordType),
      typeof now.first === "function" ? now.first() : (now.first ?? NOBODY_FIRST),
    ])
      .then(([{ practiceId, rows }, first]) => {
        if (!cancelled) setChoices({ practiceId, rows, first })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLocalError(messageForUser(caught, couldNot("load", "the list")))
      })
    return () => {
      cancelled = true
    }
  }, [step])

  useEffect(() => {
    if (!formOpen) return
    const { props: now, query: typed } = latest.current
    let cancelled = false
    async function open() {
      const [practiceId, prefill] = await Promise.all([
        listPracticeId ?? panelPracticeId(),
        now.mode === "choose" && now.prefill === undefined
          ? prefillFromSearch(now.recordType, typed.trim() || (now.newName ?? ""))
          : resolvePrefill(now.prefill),
      ])
      const context = await entry.loadFormContext(practiceId, recordId, prefill)
      return { practiceId, prefill, context }
    }
    open()
      .then((next) => {
        if (cancelled) return
        if (next.context === null && recordId) setLocalError(`This ${recordTypeName(now.recordType)} wasn’t found.`)
        else setFormLoad(next)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLocalError(messageForUser(caught, couldNot("load", "the form")))
      })
    return () => {
      cancelled = true
    }
  }, [formOpen, listPracticeId, entry, recordId])

  useEffect(() => {
    if (step !== "details" || !recordId) return
    let cancelled = false
    void entry
      .load(recordId)
      .then((data) => {
        if (cancelled) return
        if (data === null) setLocalError(`This ${recordTypeName(latest.current.props.recordType)} wasn’t found.`)
        else setLoaded({ id: recordId, data })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLocalError(messageForUser(caught, couldNot("load", "the details")))
      })
    return () => {
      cancelled = true
    }
  }, [step, recordId, entry, asked])

  useEffect(() => {
    if (!state.open) latest.current.props.onClose()
  }, [state.open])

  useEffect(() => {
    const id = state.pendingChosenId
    const { props: now, choices: listed } = latest.current
    if (!id || now.mode !== "choose" || chosenLock.current) return
    chosenLock.current = true
    setLocalError(null)
    // Inside a promise, so something thrown straight away is caught too.
    void Promise.resolve()
      .then(() => now.onChosen(id, listed?.rows.find((row) => row.id === id) ?? null))
      .then((accepted) => dispatch({ type: "chosen-result", accepted }))
      .catch((caught: unknown) => {
        dispatch({ type: "chosen-result", accepted: false })
        setLocalError(messageForUser(caught, couldNot("save")))
      })
      .finally(() => {
        chosenLock.current = false
      })
  }, [state.pendingChosenId])

  const checks = useRef(new Set<UnsavedCheck>())
  const addCheck = useCallback((check: UnsavedCheck) => {
    checks.current.add(check)
    return () => {
      checks.current.delete(check)
    }
  }, [])
  const unsaved = useCallback(() => [...checks.current].some((check) => check()), [])
  const leave = useCallback(() => dispatch({ type: "leave" }), [])
  const save = useCallback(
    (id: string, details?: RecordDetailsFlags) => {
      setLocalError(null)
      setLoaded(null)
      const now = latest.current.props
      if (now.mode === "add" && now.onAdded) now.onAdded(id)
      else dispatch({ type: "save", id, details })
    },
    []
  )
  const startEdit = useCallback(() => {
    setLocalError(null)
    setFormLoad(null)
    dispatch({ type: "edit" })
  }, [])
  const { onDeleted } = props
  const closeAfterDelete = useCallback(() => {
    const close = () => dispatch({ type: "close" })
    if (recordId) applyRecordDeleted(recordId, onDeleted, close)
    else close()
  }, [onDeleted, recordId])

  if (!state.open) return null

  const shownError = localError ?? props.error ?? null
  const loading = shownError ? null : <StatusLine>{working("Loading")}</StatusLine>
  const details = recordId && loaded?.id === recordId ? loaded.data : null

  function startAdd() {
    const blocked = choosing?.beforeAdd?.() ?? null
    setLocalError(blocked)
    if (blocked) return
    setFormLoad(null)
    dispatch({ type: "add-new" })
  }

  function title(): Title {
    if (step === "choose" && choosing) return choosing.title
    if (step === "form") return recordTypeTitle(recordType, recordId ? "Edit" : "Add")
    const name = recordTypeName(recordType)
    const own = details ? entry.titleOf(details) : ""
    return own ? asTyped(own) : name.charAt(0).toUpperCase() + name.slice(1)
  }

  return (
    <SidePanel
      title={title()}
      dirty={unsaved}
      error={step === "form" && formLoad ? null : shownError}
      saving={state.pendingChosenId != null}
      onDismiss={leave}
      goesBack={stepBehind(state) != null}
      returnFocusRef={props.returnFocusRef}
      footer={
        step === "details" ? entry.addOnly ? undefined : (
          <SidePanelFooter onEdit={startEdit} error={shownError} />
        ) : step === "choose" ? (
          <SidePanelFooter onCancel={leave} error={shownError} />
        ) : undefined
      }
    >
      {step === "choose" && choosing ? (
        <ChooseStep
          type={choosing.recordType}
          choices={choices}
          failed={shownError != null}
          query={query}
          onQuery={setQuery}
          chosenId={choosing.chosenId}
          excludeIds={choosing.excludeIds}
          busy={state.pendingChosenId != null}
          extra={choosing.extra}
          addLabel={`+ ${recordTypeTitle(recordType, "Add")}`}
          onPick={(id) => dispatch({ type: "pick-candidate", id })}
          onAdd={startAdd}
        />
      ) : null}

      {step === "form" ? (
        formLoad ? (
          <RecordFormChangesContext.Provider value={addCheck}>
            <RecordForm
              draw={entry.renderForm}
              practiceId={formLoad.practiceId}
              prefill={formLoad.prefill}
              formContext={formLoad.context}
              recordId={recordId}
              onSaved={save}
            />
            {recordId && entry.remove ? (
              <div className="pt-6">
                <EntityDeleteSection
                  kind={entry.remove.kind}
                  id={recordId}
                  deleteAction={async (options) => {
                    const result = await entry.remove!.action(recordId, formLoad.practiceId, options)
                    if (result && "success" in result && result.success) closeAfterDelete()
                    return result
                  }}
                />
              </div>
            ) : null}
          </RecordFormChangesContext.Provider>
        ) : (
          loading
        )
      ) : null}

      {step === "details" ? (
        details ? (
          <ShownAgain ask={askAgain}>
            <div className="space-y-3">
              {entry.renderDetails?.(details, {
                detailsFlags: state.detailsFlags,
              })}
            </div>
          </ShownAgain>
        ) : (
          loading
        )
      ) : null}
    </SidePanel>
  )
}

function RecordForm({ draw, ...props }: { draw: RecordTypeEntry["renderForm"] } & Parameters<RecordTypeEntry["renderForm"]>[0]) {
  return draw(props)
}

const SEARCH_WORDS: Record<PickerType, string> = {
  client: "Search by name",
  professional: "Search by name, role or clinic",
  organisation: "Search by name, type or address",
}

/** Search, the list, and "+ Add …" (PN-2.3). The same for everyone who can be chosen. */
function ChooseStep({
  type,
  choices,
  failed,
  query,
  onQuery,
  chosenId,
  excludeIds,
  busy,
  extra,
  addLabel,
  onPick,
  onAdd,
}: {
  type: PickerType
  choices: Choices | null
  failed: boolean
  query: string
  onQuery: (query: string) => void
  chosenId?: string
  excludeIds?: readonly string[]
  busy: boolean
  extra?: ReactNode
  addLabel: string
  onPick: (id: string) => void
  onAdd: () => void
}) {
  const matching = (choices?.rows ?? []).filter(
    (row) => !excludeIds?.includes(row.id) && matchesSearch(row, query)
  )
  const first = choices?.first ?? NOBODY_FIRST
  const byId = new Map(matching.map((row) => [row.id, row]))
  const firstRows = first.ids.flatMap((id) => byId.get(id) ?? [])
  const firstIds = new Set(firstRows.map((row) => row.id))
  const shownFirst = firstRows.slice(0, PICKER_SHOWN)
  const shownRest = matching
    .filter((row) => !firstIds.has(row.id))
    .slice(0, PICKER_SHOWN - shownFirst.length)
  const hidden = matching.length - shownFirst.length - shownRest.length

  const all = choices?.rows.length ?? 0
  const things = PICKER_PLURAL[type]
  const nobody = query.trim()
    ? noneMatch(things)
    : all > 0
      ? `Every ${things.slice(0, -1)} is already on this list.`
      : emptyList(things)

  function list(rows: PickerRow[]) {
    return (
      <ul className="space-y-2">
        {rows.map((row) => {
          const chosen = row.id === chosenId
          return (
            <li key={row.id}>
              <button
                type="button"
                data-picker-row=""
                aria-current={chosen || undefined}
                className={fieldPickerRowLook({ selected: chosen, disabled: busy })}
                disabled={busy}
                onClick={() => onPick(row.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{row.label}</span>
                  {row.detail ? (
                    <span className="block text-[13px] leading-snug break-words text-muted-foreground">
                      {row.detail}
                    </span>
                  ) : null}
                </span>
                {row.id === first.bestId ? (
                  <span className="shrink-0 text-xs text-muted-foreground">Best match</span>
                ) : null}
                {chosen ? <Check aria-hidden className="size-4 shrink-0" /> : null}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="space-y-3">
      {extra}
      <SearchField
        id="record_panel_search"
        label={SEARCH_WORDS[type]}
        hideLabel
        value={query}
        onChange={onQuery}
        placeholder={SEARCH_WORDS[type]}
      />
      {!choices ? (
        failed ? null : <StatusLine>{working("Loading")}</StatusLine>
      ) : matching.length === 0 ? (
        <EmptyLine>{nobody}</EmptyLine>
      ) : (
        <>
          {shownFirst.length > 0 ? (
            <>
              {first.title ? <SubHeading>{first.title}</SubHeading> : null}
              {list(shownFirst)}
            </>
          ) : null}
          {shownRest.length > 0 ? (
            <>
              {first.title && shownFirst.length > 0 ? (
                <SubHeading>Everyone else</SubHeading>
              ) : null}
              {list(shownRest)}
            </>
          ) : null}
          {hidden > 0 ? (
            <p className="text-[13px] text-muted-foreground">
              {hidden} more. Search to find them.
            </p>
          ) : null}
        </>
      )}
      <AddButton disabled={busy || !choices} onClick={onAdd}>
        {addLabel}
      </AddButton>
    </div>
  )
}

const PICKER_PLURAL: Record<PickerType, string> = {
  client: "clients",
  professional: "professionals",
  organisation: "organisations",
}
