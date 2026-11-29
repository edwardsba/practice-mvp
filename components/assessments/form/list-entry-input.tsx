"use client"

import { useEffect, useRef, useState } from "react"

import { RadioOptionList } from "@/components/assessments/form/radio-option-list"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  addAnotherListButtonLabel,
  currentCalendarYear,
  formatHistoryListEntryLine,
  formatPersonListEntryLine,
  isHistoryEntryBlank,
  isPersonEntryBlank,
  listEntrySheetTitle,
  listFieldLabel,
  parseHistoryListEntry,
  parsePersonListEntry,
  PERSON_LIST_FIELD_KEYS,
  presetPersonListAnswers,
  serializeHistoryListEntry,
  serializePersonListEntry,
  setPersonPassedAway,
  type FormListConfig,
  type HistoryListEntry,
  type PersonListEntry,
  type PersonListFieldKey,
} from "@/lib/assessments/form-lists"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

const LIVES_WITH_OPTIONS = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
]

type Mode = "person" | "history"

/** How the open entry is shown. Default inline keeps practitioner forms unchanged (CP-7). */
export type ListEntryPresentation = "inline" | "sheet"

function useMinWidthMd(): boolean {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)")
    const sync = () => setMatches(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])
  return matches
}

/**
 * Repeating person_list / history_list control. Collapsed rows; one open editor;
 * dashed "+ Add …" below. Blank entries are dropped when Done / Add commits.
 * Client forms can open the editor in a sheet (CP-7).
 */
export function ListEntryInput({
  id,
  mode,
  values,
  onChange,
  config,
  disabled,
  error,
  presentation = "inline",
}: {
  id: string
  mode: Mode
  values: string[]
  onChange: (next: string[]) => void
  config: FormListConfig | null | undefined
  disabled?: boolean
  error?: boolean
  presentation?: ListEntryPresentation
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [draft, setDraft] = useState<PersonListEntry | HistoryListEntry>({})
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null)
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const entryRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
  const addButtonRef = useRef<HTMLButtonElement | null>(null)
  const scrollTargetRef = useRef<HTMLDivElement | null>(null)
  const isMdUp = useMinWidthMd()
  const useSheet = presentation === "sheet"

  const addLabel =
    config?.addButtonLabel?.trim() ||
    (mode === "person" ? "+ Add a person" : "+ Add another")
  const addButtonText =
    values.length > 0 ? addAnotherListButtonLabel(addLabel) : addLabel
  const allowAdd = config?.allowAdd !== false
  const presets = mode === "person" ? config?.presetEntries : undefined
  const usePresets = Boolean(presets && presets.length > 0)
  const personFields: PersonListFieldKey[] =
    mode === "person"
      ? (config?.fields ?? [...PERSON_LIST_FIELD_KEYS]).filter((key) =>
          (PERSON_LIST_FIELD_KEYS as readonly string[]).includes(key)
        )
      : []
  const combineAgePassedAway =
    personFields.includes("age") && personFields.includes("passedAway")

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    }
  }, [])

  // Seed preset person_list rows when answers are empty (new form).
  useEffect(() => {
    if (!usePresets || disabled) return
    if (values.length > 0) return
    const seeded = presetPersonListAnswers(config)
    if (seeded.length > 0) onChange(seeded)
    // Only when values are empty and presets exist.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once on mount/empty
  }, [usePresets, values.length, disabled])

  function openEntry(index: number) {
    if (disabled) return
    if (index < 0 || index >= values.length) {
      setDraft({})
      setOpenIndex(index)
      return
    }
    const raw = values[index]
    if (mode === "person") {
      setDraft(parsePersonListEntry(raw, config) ?? {})
    } else {
      setDraft(parseHistoryListEntry(raw) ?? {})
    }
    setOpenIndex(index)
  }

  function discardOpen() {
    setOpenIndex(null)
    setDraft({})
  }

  function afterCommitScrollAndHighlight(index: number) {
    if (!useSheet) return
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    setHighlightIndex(index)
    requestAnimationFrame(() => {
      const entryEl = entryRefs.current.get(index)
      const target = scrollTargetRef.current ?? entryEl ?? addButtonRef.current
      target?.scrollIntoView({ block: "center", behavior: "smooth" })
    })
    highlightTimerRef.current = setTimeout(() => {
      setHighlightIndex(null)
      highlightTimerRef.current = null
    }, 2000)
  }

  function commitOpen() {
    if (openIndex == null) return
    const next = [...values]
    let committedIndex: number | null = null
    if (mode === "person") {
      const entry = draft as PersonListEntry
      if (isPersonEntryBlank(entry)) {
        if (openIndex < next.length) next.splice(openIndex, 1)
      } else {
        const serialized = serializePersonListEntry(entry)
        if (openIndex < next.length) {
          next[openIndex] = serialized
          committedIndex = openIndex
        } else {
          next.push(serialized)
          committedIndex = next.length - 1
        }
      }
    } else {
      const entry = draft as HistoryListEntry
      if (isHistoryEntryBlank(entry)) {
        if (openIndex < next.length) next.splice(openIndex, 1)
      } else {
        const serialized = serializeHistoryListEntry(entry)
        if (openIndex < next.length) {
          next[openIndex] = serialized
          committedIndex = openIndex
        } else {
          next.push(serialized)
          committedIndex = next.length - 1
        }
      }
    }
    onChange(next)
    setOpenIndex(null)
    setDraft({})
    if (committedIndex != null) afterCommitScrollAndHighlight(committedIndex)
  }

  function removeOpen() {
    if (openIndex == null) return
    if (openIndex < values.length) {
      onChange(values.filter((_, i) => i !== openIndex))
    }
    setOpenIndex(null)
    setDraft({})
  }

  function startAdd() {
    if (disabled) return
    if (openIndex != null && !useSheet) commitOpen()
    setDraft({})
    setOpenIndex(values.length)
  }

  function collapsedLine(raw: string, index: number) {
    const highlighted = highlightIndex === index
    if (mode === "person") {
      const entry = parsePersonListEntry(raw, config)
      if (!entry) return null
      const { name, details } = formatPersonListEntryLine(entry, config, "client")
      return (
        <div
          key={`${id}-row-${index}`}
          ref={(el) => {
            entryRefs.current.set(index, el)
          }}
          className={cn(
            "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2 transition-colors",
            error && "border-destructive",
            highlighted && statusColours.done.soft
          )}
        >
          <p className="min-w-0 flex-1 text-sm">
            <span className="text-foreground">{name}</span>
            {details ? <span className="text-muted-foreground"> · {details}</span> : null}
          </p>
          {!disabled ? (
            <button
              type="button"
              className="shrink-0 text-sm text-primary underline-offset-4 hover:underline"
              onClick={() => openEntry(index)}
            >
              Edit
            </button>
          ) : null}
        </div>
      )
    }
    const entry = parseHistoryListEntry(raw)
    if (!entry) return null
    return (
      <div
        key={`${id}-row-${index}`}
        ref={(el) => {
          entryRefs.current.set(index, el)
        }}
        className={cn(
          "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2 transition-colors",
          error && "border-destructive",
          highlighted && statusColours.done.soft
        )}
      >
        <p className="min-w-0 flex-1 text-sm text-foreground">
          {formatHistoryListEntryLine(entry)}
        </p>
        {!disabled ? (
          <button
            type="button"
            className="shrink-0 text-sm text-primary underline-offset-4 hover:underline"
            onClick={() => openEntry(index)}
          >
            Edit
          </button>
        ) : null}
      </div>
    )
  }

  function renderAgePassedAwayRow(
    person: PersonListEntry,
    passedAway: boolean,
    setPerson: (next: PersonListEntry) => void,
    fieldIdPrefix: string
  ) {
    return (
      <div key="age-passedAway" className="space-y-1.5">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">
              {passedAway ? "Age when they passed away" : listFieldLabel(config, "age")}
            </p>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              value={person.age ?? ""}
              disabled={disabled}
              className="min-h-11 max-w-32"
              onChange={(event) => {
                const raw = event.target.value
                if (raw === "") {
                  const next = { ...person }
                  delete next.age
                  setPerson(next)
                  return
                }
                const n = Number(raw)
                if (!Number.isInteger(n)) return
                setPerson({ ...person, age: n })
              }}
            />
          </div>
          <label
            htmlFor={`${fieldIdPrefix}-passed-away`}
            className="flex min-h-11 cursor-pointer items-center gap-2 py-2"
          >
            <input
              id={`${fieldIdPrefix}-passed-away`}
              type="checkbox"
              checked={passedAway}
              disabled={disabled}
              onChange={() => setPerson(setPersonPassedAway(person, !passedAway))}
              className="size-4 shrink-0 rounded border border-muted-foreground"
            />
            <span className="text-sm font-medium">
              {listFieldLabel(config, "passedAway")}
            </span>
          </label>
        </div>
      </div>
    )
  }

  function renderPersonFieldsFor(
    person: PersonListEntry,
    setPerson: (next: PersonListEntry) => void,
    fieldIdPrefix: string,
    options?: { hideRelationship?: boolean }
  ) {
    const passedAway = person.passedAway === true
    const firstNameLabel = listFieldLabel(config, "firstName")
    return (
      <div className="space-y-3">
        {personFields.map((field) => {
          if (field === "relationship" && options?.hideRelationship) return null
          if (field === "firstName") {
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{firstNameLabel}</p>
                <Input
                  value={person.firstName ?? ""}
                  disabled={disabled}
                  className="min-h-11"
                  onChange={(event) =>
                    setPerson({ ...person, firstName: event.target.value })
                  }
                />
                {firstNameLabel === "First name or initials" ? (
                  <p className="text-xs text-muted-foreground">Initials are fine.</p>
                ) : null}
              </div>
            )
          }
          if (field === "passedAway") {
            if (combineAgePassedAway) return null
            const tickId = `${fieldIdPrefix}-passed-away`
            return (
              <label
                key={field}
                htmlFor={tickId}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2",
                  passedAway ? "border-primary bg-primary/5" : "border-input"
                )}
              >
                <input
                  id={tickId}
                  type="checkbox"
                  checked={passedAway}
                  disabled={disabled}
                  onChange={() => setPerson(setPersonPassedAway(person, !passedAway))}
                  className="size-4 shrink-0 rounded border border-muted-foreground"
                />
                <span className="text-sm font-medium">
                  {listFieldLabel(config, "passedAway")}
                </span>
              </label>
            )
          }
          if (field === "age") {
            if (combineAgePassedAway) {
              return renderAgePassedAwayRow(person, passedAway, setPerson, fieldIdPrefix)
            }
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">
                  {passedAway
                    ? "Age when they passed away"
                    : listFieldLabel(config, "age")}
                </p>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  value={person.age ?? ""}
                  disabled={disabled}
                  className="min-h-11 max-w-32"
                  onChange={(event) => {
                    const raw = event.target.value
                    if (raw === "") {
                      const next = { ...person }
                      delete next.age
                      setPerson(next)
                      return
                    }
                    const n = Number(raw)
                    if (!Number.isInteger(n)) return
                    setPerson({ ...person, age: n })
                  }}
                />
              </div>
            )
          }
          if (field === "deathYear") {
            if (!passedAway) return null
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">
                  {listFieldLabel(config, "deathYear")}
                </p>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1900}
                  max={currentCalendarYear()}
                  value={person.deathYear ?? ""}
                  disabled={disabled}
                  className="min-h-11 max-w-32"
                  onChange={(event) => {
                    const raw = event.target.value
                    if (raw === "") {
                      const next = { ...person }
                      delete next.deathYear
                      setPerson(next)
                      return
                    }
                    const n = Number(raw)
                    if (!Number.isInteger(n)) return
                    setPerson({ ...person, deathYear: n })
                  }}
                />
                <p className="text-xs text-muted-foreground">A rough guess is fine.</p>
              </div>
            )
          }
          if (field === "relationship") {
            const optionsList = (config?.relationshipChoices ?? []).map((c, i) => ({
              label: c.label,
              value: c.value,
              displayOrder: i + 1,
            }))
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">
                  {listFieldLabel(config, "relationship")}
                </p>
                <RadioOptionList
                  options={optionsList}
                  value={person.relationship}
                  disabled={disabled}
                  onValueChange={(value) => setPerson({ ...person, relationship: value })}
                />
              </div>
            )
          }
          if (field === "livesWith") {
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{listFieldLabel(config, "livesWith")}</p>
                <RadioOptionList
                  options={LIVES_WITH_OPTIONS}
                  value={person.livesWith}
                  disabled={disabled}
                  onValueChange={(value) =>
                    setPerson({ ...person, livesWith: value === "yes" ? "yes" : "no" })
                  }
                />
              </div>
            )
          }
          if (field === "fromYear" || field === "toYear") {
            const current = field === "fromYear" ? person.fromYear : person.toYear
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{listFieldLabel(config, field)}</p>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  max={9999}
                  value={current ?? ""}
                  disabled={disabled}
                  className="min-h-11 max-w-32"
                  onChange={(event) => {
                    const raw = event.target.value
                    if (raw === "") {
                      const next = { ...person }
                      delete next[field]
                      setPerson(next)
                      return
                    }
                    const n = Number(raw)
                    if (!Number.isInteger(n)) return
                    setPerson({ ...person, [field]: n })
                  }}
                />
              </div>
            )
          }
          if (field === "howEnded") {
            const optionsList = (config?.howEndedChoices ?? []).map((c, i) => ({
              label: c.label,
              value: c.value,
              displayOrder: i + 1,
            }))
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{listFieldLabel(config, "howEnded")}</p>
                <RadioOptionList
                  options={optionsList}
                  value={person.howEnded}
                  disabled={disabled}
                  onValueChange={(value) => setPerson({ ...person, howEnded: value })}
                />
              </div>
            )
          }
          return null
        })}
      </div>
    )
  }

  function renderPersonFields() {
    return renderPersonFieldsFor(draft as PersonListEntry, setDraft, id)
  }

  function updatePresetEntry(index: number, next: PersonListEntry) {
    const presetsList = config?.presetEntries ?? []
    const seeded = presetPersonListAnswers(config)
    const base =
      values.length >= presetsList.length
        ? [...values]
        : seeded.map((raw, i) => values[i] ?? raw)
    // Keep the preset relationship even if the editor cleared other fields.
    const withRelationship = {
      ...next,
      relationship: presetsList[index]?.relationship ?? next.relationship,
    }
    base[index] = serializePersonListEntry(withRelationship)
    onChange(base)
  }

  function renderHistoryFields() {
    const history = draft as HistoryListEntry
    return (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{listFieldLabel(config, "what")}</p>
          <Input
            value={history.what ?? ""}
            disabled={disabled}
            className="min-h-11"
            onChange={(event) => setDraft({ ...history, what: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{listFieldLabel(config, "when")}</p>
          <Input
            value={history.when ?? ""}
            disabled={disabled}
            className="min-h-11"
            placeholder="e.g. about age 25 or 2019"
            onChange={(event) => setDraft({ ...history, when: event.target.value })}
          />
        </div>
      </div>
    )
  }

  const isEditingExisting = openIndex != null && openIndex < values.length
  const sheetOpen = useSheet && openIndex != null
  const sheetTitle = listEntrySheetTitle(addLabel, isEditingExisting)
  const personNumber = openIndex == null ? 0 : Math.min(openIndex, values.length) + 1

  function editorBody() {
    return mode === "person" ? renderPersonFields() : renderHistoryFields()
  }

  /** Desktop dialog footer: Remove · Cancel · Done (BT-3). */
  function dialogFooter() {
    return (
      <>
        {isEditingExisting && !disabled ? (
          <Button
            type="button"
            variant="destructive"
            className="min-h-11 sm:mr-auto"
            onClick={removeOpen}
          >
            Remove
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={discardOpen}
        >
          Cancel
        </Button>
        {!disabled ? (
          <Button type="button" className="min-h-11" onClick={commitOpen}>
            Done
          </Button>
        ) : null}
      </>
    )
  }

  /**
   * Phone sheet actions live in the scrolling content (CP-7, PH-5): Done full
   * width first, Cancel under it — never fixed/sticky at the bottom.
   */
  function phoneSheetActions() {
    return (
      <div className="space-y-2 pt-2">
        {!disabled ? (
          <Button type="button" className="min-h-11 w-full" onClick={commitOpen}>
            Done
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={discardOpen}
        >
          Cancel
        </Button>
        {isEditingExisting && !disabled ? (
          <Button
            type="button"
            variant="destructive"
            className="min-h-11 w-full"
            onClick={removeOpen}
          >
            Remove
          </Button>
        ) : null}
      </div>
    )
  }

  if (usePresets && presets) {
    const seeded = presetPersonListAnswers(config)
    const rows =
      values.length >= presets.length
        ? values
        : seeded.map((raw, i) => values[i] ?? raw)
    return (
      <div className="space-y-3" id={id}>
        {presets.map((preset, index) => {
          const person =
            parsePersonListEntry(rows[index] ?? "", config) ?? {
              relationship: preset.relationship,
            }
          return (
            <div
              key={`${id}-preset-${preset.relationship}-${index}`}
              className={cn(
                "space-y-3 rounded-md border p-3",
                error && "border-destructive"
              )}
            >
              <p className="text-sm font-semibold">{preset.title}</p>
              {renderPersonFieldsFor(
                person,
                (next) => updatePresetEntry(index, next),
                `${id}-preset-${index}`,
                { hideRelationship: true }
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="space-y-2" id={id} ref={scrollTargetRef}>
      {values.map((raw, index) =>
        !useSheet && openIndex === index ? null : collapsedLine(raw, index)
      )}

      {!useSheet && openIndex != null ? (
        <div
          className={cn(
            "space-y-3 rounded-md border p-3",
            error && "border-destructive"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {mode === "person" ? `Person ${personNumber}` : `Entry ${personNumber}`}
            </p>
            {!disabled ? (
              <button
                type="button"
                className="text-sm text-muted-foreground hover:text-destructive"
                onClick={removeOpen}
              >
                Remove
              </button>
            ) : null}
          </div>
          {editorBody()}
          {!disabled ? (
            <Button type="button" className="min-h-11 w-full" onClick={commitOpen}>
              Done
            </Button>
          ) : null}
        </div>
      ) : null}

      {!disabled && allowAdd && (useSheet || openIndex == null) ? (
        <button
          type="button"
          ref={addButtonRef}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-dashed px-3 text-sm"
          onClick={startAdd}
        >
          {addButtonText}
        </button>
      ) : null}

      {useSheet && isMdUp ? (
        <Dialog
          open={sheetOpen}
          onOpenChange={(open) => {
            if (!open) discardOpen()
          }}
        >
          <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
            <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12 text-left">
              <DialogTitle>{sheetTitle}</DialogTitle>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{editorBody()}</div>
            <DialogFooter className="shrink-0 flex-row flex-wrap items-center gap-2 border-t px-4 py-3 sm:justify-end">
              {dialogFooter()}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {useSheet && !isMdUp ? (
        <Sheet
          open={sheetOpen}
          onOpenChange={(open) => {
            if (!open) discardOpen()
          }}
        >
          <SheetContent
            side="bottom"
            showCloseButton
            className="flex h-[100dvh] max-h-[100dvh] flex-col gap-0 overflow-hidden rounded-none p-0"
          >
            <SheetHeader className="shrink-0 border-b px-4 py-3 pr-12 text-left">
              <SheetTitle>{sheetTitle}</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <div className="space-y-3">
                {editorBody()}
                {phoneSheetActions()}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  )
}
