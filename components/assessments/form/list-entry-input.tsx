"use client"

import { useEffect, useRef, useState } from "react"

import { RadioOptionList } from "@/components/assessments/form/radio-option-list"
import { FlexibleDateField, FlexibleRangeField } from "@/components/shared/date-fields"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import {
  addAnotherListButtonLabel,
  CONDITION_PREFILL_HINT,
  EMPTY_LIST_CARD_JSON,
  formatHistoryListEntryLine,
  formatPersonListEntryLine,
  firstEmptyRequiredForAddField,
  isHistoryEntryBlank,
  isPersonEntryBlank,
  lastCardReadyForAdd,
  requiredForAddHint,
  listCardHasTypedContent,
  listCardTitle,
  listFieldLabel,
  listFieldHelp,
  currentCalendarYear,
  parseHistoryListEntry,
  parsePersonListEntry,
  PERSON_LIST_FIELD_KEYS,
  presetPersonListAnswers,
  readListCardSeedTitle,
  serializeHistoryListEntry,
  serializePersonListEntry,
  setPersonPassedAway,
  type FormListConfig,
  type HistoryListEntry,
  type PersonListEntry,
  type PersonListFieldKey,
} from "@/lib/assessments/form-lists"
import {
  flexibleDateToPersonAge,
  flexibleDateToYearNumber,
  personAgeToFlexibleDate,
  storedAgeRoundTrips,
  yearNumberToFlexibleDate,
} from "@/lib/assessments/person-list-dates"
import { isPartialDate, parsePartialDate } from "@/lib/dates/partial-date"
import { todayDateString } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

function HistoryWhenField({
  id,
  label,
  value,
  clientDateOfBirth,
  onChange,
}: {
  id: string
  label: string
  value: string
  clientDateOfBirth: string | null
  onChange: (when: string) => void
}) {
  const partial = isPartialDate(value) ? value.trim() : ""
  const previous = value.trim() && !partial ? value.trim() : ""
  const birth = clientDateOfBirth?.trim() || null
  return (
    <div className="min-w-0 space-y-1.5">
      <FlexibleDateField
        id={id}
        dateLabel={label}
        value={partial}
        mode={birth ? "client-at-event" : "date-only"}
        clientDateOfBirth={birth}
        onChange={(next) => onChange(next || previous)}
      />
      {previous && !partial ? (
        <p className="text-sm text-muted-foreground">Previously entered: {previous}</p>
      ) : null}
    </div>
  )
}

function PreviouslyEntered({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">Previously entered: {text}</p>
}

/** Living age stays a stored number. The dial shows the year that age works out to. */
function PersonAgeField({
  id,
  label,
  age,
  disabled,
  onAgeChange,
}: {
  id: string
  label: string
  age: number | undefined
  disabled?: boolean
  onAgeChange: (age: number | undefined) => void
}) {
  const asOf = todayDateString()
  const derived = personAgeToFlexibleDate(age, asOf)
  const [draft, setDraft] = useState<string | null>(null)
  const draftAge = draft == null || draft === "" ? undefined : flexibleDateToPersonAge(draft, asOf)
  const draftMatches = draft != null && draftAge === age
  const value = draftMatches ? draft : derived
  const previous =
    age != null && !draftMatches && !storedAgeRoundTrips(age, asOf) ? String(age) : ""

  return (
    <div className="min-w-0 space-y-1.5">
      <FlexibleDateField
        id={id}
        dateLabel={label}
        mode="person"
        value={previous ? "" : value}
        disabled={disabled}
        onChange={(next) => {
          setDraft(next)
          if (next === "") {
            onAgeChange(undefined)
            return
          }
          const nextAge = flexibleDateToPersonAge(next, asOf)
          if (nextAge !== undefined) onAgeChange(nextAge)
        }}
      />
      {previous ? <PreviouslyEntered text={previous} /> : null}
    </div>
  )
}

/** A stored year. Month and day can be picked while the card is open; only the year is stored. */
function PersonYearField({
  id,
  label,
  year,
  disabled,
  help,
  onYearChange,
}: {
  id: string
  label: string
  year: number | undefined
  disabled?: boolean
  help?: string
  onYearChange: (year: number | undefined) => void
}) {
  const stored = yearNumberToFlexibleDate(year)
  const [draft, setDraft] = useState<string | null>(null)
  const draftYear = draft == null ? null : (parsePartialDate(draft).year ?? null)
  const value = draft != null && draftYear === (year ?? null) ? draft : stored

  return (
    <div className="min-w-0 space-y-1.5">
      <FlexibleDateField
        id={id}
        dateLabel={label}
        mode="date-only"
        value={value}
        disabled={disabled}
        onChange={(next) => {
          setDraft(next)
          onYearChange(next === "" ? undefined : flexibleDateToYearNumber(next))
        }}
      />
      {help ? <p className="text-xs text-muted-foreground">{help}</p> : null}
    </div>
  )
}

function PersonYearRangeField({
  id,
  startLabel,
  endLabel,
  fromYear,
  toYear,
  disabled,
  onChange,
}: {
  id: string
  startLabel: string
  endLabel: string
  fromYear: number | undefined
  toYear: number | undefined
  disabled?: boolean
  onChange: (next: { fromYear: number | undefined; toYear: number | undefined }) => void
}) {
  const storedStart = yearNumberToFlexibleDate(fromYear)
  const storedEnd = yearNumberToFlexibleDate(toYear)
  const [startDraft, setStartDraft] = useState<string | null>(null)
  const [endDraft, setEndDraft] = useState<string | null>(null)
  const startYear = startDraft == null ? null : (parsePartialDate(startDraft).year ?? null)
  const endYear = endDraft == null ? null : (parsePartialDate(endDraft).year ?? null)
  const start = startDraft != null && startYear === (fromYear ?? null) ? startDraft : storedStart
  const end = endDraft != null && endYear === (toYear ?? null) ? endDraft : storedEnd

  return (
    <FlexibleRangeField
      id={id}
      mode="date-only"
      startLabel={startLabel}
      endLabel={endLabel}
      start={start}
      end={end}
      disabled={disabled}
      onStartChange={(next) => {
        setStartDraft(next)
        onChange({
          fromYear: next === "" ? undefined : flexibleDateToYearNumber(next),
          toYear,
        })
      }}
      onEndChange={(next) => {
        setEndDraft(next)
        onChange({
          fromYear,
          toYear: next === "" ? undefined : flexibleDateToYearNumber(next),
        })
      }}
    />
  )
}

const LIVES_WITH_OPTIONS = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
]

type Mode = "person" | "history"

/** How entries are shown. Default inline keeps practitioner forms unchanged. Cards = client CP-7. */
export type ListEntryPresentation = "inline" | "cards"

/**
 * Repeating person_list / history_list control.
 * Practitioner: collapsed rows + one open editor; dashed "+ Add …" below.
 * Client (cards): each entry is an open card on the page (CP-7); no pop-up.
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
  showConditionHint = false,
  clientDateOfBirth = null,
}: {
  id: string
  mode: Mode
  values: string[]
  onChange: (next: string[]) => void
  config: FormListConfig | null | undefined
  disabled?: boolean
  error?: boolean
  presentation?: ListEntryPresentation
  /** CP-11 muted line on a seeded card until the client touches it. */
  showConditionHint?: boolean
  clientDateOfBirth?: string | null
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [draft, setDraft] = useState<PersonListEntry | HistoryListEntry>({})
  const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null)
  const focusIndexRef = useRef<number | null>(null)
  const useCards = presentation === "cards"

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

  // Seed preset person_list rows when answers are empty (new form).
  useEffect(() => {
    if (!usePresets || disabled) return
    if (values.length > 0) return
    const seeded = presetPersonListAnswers(config)
    if (seeded.length > 0) onChange(seeded)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once on mount/empty
  }, [usePresets, values.length, disabled])

  // Client cards (CP-7): when a list becomes visible with no entries, add one empty card.
  useEffect(() => {
    if (!useCards || usePresets || disabled || !allowAdd) return
    if (config?.startEmpty) return
    if (values.length > 0) return
    onChange([EMPTY_LIST_CARD_JSON])
    focusIndexRef.current = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-add when list opens empty
  }, [useCards, usePresets, values.length, disabled, allowAdd])

  // Focus the first field of a newly added card.
  useEffect(() => {
    const index = focusIndexRef.current
    if (index == null) return
    const el = document.getElementById(`${id}-card-${index}-first`)
    if (el instanceof HTMLInputElement) {
      el.focus()
      focusIndexRef.current = null
    }
  }, [values.length, id])

  function openEntry(index: number) {
    if (disabled) return
    if (index < 0 || index >= values.length) {
      setDraft({})
      setOpenIndex(index)
      return
    }
    const raw = values[index]
    if (mode === "person") {
      setDraft(parsePersonListEntry(raw, config, { keepTyping: true }) ?? {})
    } else {
      setDraft(parseHistoryListEntry(raw, { keepTyping: true }) ?? {})
    }
    setOpenIndex(index)
  }

  function commitOpen() {
    if (openIndex == null) return
    const next = [...values]
    if (mode === "person") {
      const entry = draft as PersonListEntry
      if (isPersonEntryBlank(entry)) {
        if (openIndex < next.length) next.splice(openIndex, 1)
      } else {
        const serialized = serializePersonListEntry(entry)
        if (openIndex < next.length) next[openIndex] = serialized
        else next.push(serialized)
      }
    } else {
      const entry = draft as HistoryListEntry
      if (isHistoryEntryBlank(entry)) {
        if (openIndex < next.length) next.splice(openIndex, 1)
      } else {
        const serialized = serializeHistoryListEntry(entry)
        if (openIndex < next.length) next[openIndex] = serialized
        else next.push(serialized)
      }
    }
    onChange(next)
    setOpenIndex(null)
    setDraft({})
  }

  function removeOpen() {
    if (openIndex == null) return
    if (openIndex < values.length) {
      onChange(values.filter((_, i) => i !== openIndex))
    }
    setOpenIndex(null)
    setDraft({})
  }

  const addBlocked =
    useCards && values.length > 0 && !lastCardReadyForAdd(mode, values, config)

  function focusFirstEmptyKeyField() {
    const index = values.length - 1
    if (index < 0) return
    const field = firstEmptyRequiredForAddField(mode, values[index] ?? "", config)
    const targetId =
      field === "firstName" || field === "lastName" || field === "what" || !field
        ? `${id}-card-${index}-first`
        : `${id}-card-${index}-${field}`
    const el = document.getElementById(targetId)
    if (el instanceof HTMLElement) el.focus()
  }

  function startAdd() {
    if (disabled) return
    if (addBlocked) return
    if (useCards) {
      const next = [...values, EMPTY_LIST_CARD_JSON]
      focusIndexRef.current = next.length - 1
      onChange(next)
      return
    }
    if (openIndex != null) commitOpen()
    setDraft({})
    setOpenIndex(values.length)
  }

  function readPersonCard(raw: string): PersonListEntry {
    return parsePersonListEntry(raw, config, { keepTyping: true }) ?? {}
  }

  function readHistoryCard(raw: string): HistoryListEntry {
    return parseHistoryListEntry(raw, { keepTyping: true }) ?? {}
  }

  function updateCard(index: number, next: PersonListEntry | HistoryListEntry) {
    const base = [...values]
    while (base.length <= index) base.push(EMPTY_LIST_CARD_JSON)
    if (mode === "person") {
      const person = next as PersonListEntry
      const personHasTypedText = [
        person.firstName,
        person.lastName,
        person.phone,
        person.role,
        person.organisation,
      ].some((value) => typeof value === "string" && value.length > 0)
      base[index] =
        isPersonEntryBlank(person) && !personHasTypedText
          ? EMPTY_LIST_CARD_JSON
          : serializePersonListEntry(person)
    } else {
      const history = next as HistoryListEntry
      const historyHasTypedText =
        (typeof history.what === "string" && history.what.length > 0) ||
        (typeof history.when === "string" && history.when.length > 0)
      base[index] =
        isHistoryEntryBlank(history) && !historyHasTypedText
          ? EMPTY_LIST_CARD_JSON
          : serializeHistoryListEntry(history)
    }
    onChange(base)
  }

  function requestRemoveCard(index: number) {
    if (disabled) return
    const raw = values[index] ?? EMPTY_LIST_CARD_JSON
    if (!listCardHasTypedContent(mode, raw, config)) {
      removeCardAt(index)
      return
    }
    setConfirmRemoveIndex(index)
  }

  function removeCardAt(index: number) {
    onChange(values.filter((_, i) => i !== index))
    setConfirmRemoveIndex(null)
  }

  function collapsedLine(raw: string, index: number) {
    if (mode === "person") {
      const entry = parsePersonListEntry(raw, config)
      if (!entry) return null
      const { name, details } = formatPersonListEntryLine(entry, config, "client")
      return (
        <div
          key={`${id}-row-${index}`}
          className={cn(
            "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2",
            error && "border-destructive"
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
        className={cn(
          "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2",
          error && "border-destructive"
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

  function applyPersonAge(person: PersonListEntry, age: number | undefined): PersonListEntry {
    const next = { ...person }
    if (age == null) delete next.age
    else next.age = age
    return next
  }

  function applyPersonYear(
    person: PersonListEntry,
    key: "fromYear" | "toYear" | "deathYear",
    year: number | undefined
  ): PersonListEntry {
    const next = { ...person }
    if (year == null) delete next[key]
    else next[key] = year
    return next
  }

  /** Person list has no birth date, so a death is a year only. An old age still shows. */
  function renderDeathDate(
    person: PersonListEntry,
    setPerson: (next: PersonListEntry) => void,
    fieldIdPrefix: string
  ) {
    const previousAge = person.age != null ? `aged ${person.age}` : ""
    return (
      <div key="death-date" className="min-w-0 space-y-1.5">
        <PersonYearField
          id={`${fieldIdPrefix}-death-year`}
          label={listFieldLabel(config, "deathYear")}
          year={person.deathYear}
          disabled={disabled}
          help="A rough guess is fine."
          onYearChange={(year) => {
            if (year != null && (year < 1900 || year > currentCalendarYear())) return
            setPerson(applyPersonYear(person, "deathYear", year))
          }}
        />
        {previousAge ? <PreviouslyEntered text={previousAge} /> : null}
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
      <div key="age-passedAway" className="min-w-0 space-y-3">
        {passedAway ? (
          personFields.includes("deathYear") ? null : renderDeathDate(person, setPerson, fieldIdPrefix)
        ) : (
          <PersonAgeField
            id={`${fieldIdPrefix}-age`}
            label={listFieldLabel(config, "age")}
            age={person.age}
            disabled={disabled}
            onAgeChange={(age) => setPerson(applyPersonAge(person, age))}
          />
        )}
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
    )
  }

  function renderPersonFieldsFor(
    person: PersonListEntry,
    setPerson: (next: PersonListEntry) => void,
    fieldIdPrefix: string,
    options?: { hideRelationship?: boolean; cardIndex?: number }
  ) {
    const passedAway = person.passedAway === true
    const firstNameLabel = listFieldLabel(config, "firstName")
    return (
      <div className="space-y-3">
        {personFields.map((field) => {
          if (field === "relationship" && options?.hideRelationship) return null
          if (field === "firstName") {
            const help = listFieldHelp(config, "firstName")
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{firstNameLabel}</p>
                <Input
                  id={
                    options?.cardIndex != null
                      ? `${id}-card-${options.cardIndex}-first`
                      : undefined
                  }
                  value={person.firstName ?? ""}
                  disabled={disabled}
                  className="min-h-11"
                  onChange={(event) =>
                    setPerson({ ...person, firstName: event.target.value })
                  }
                />
                {help ? (
                  <p className="text-xs text-muted-foreground">{help}</p>
                ) : firstNameLabel === "First name or initials" ? (
                  <p className="text-xs text-muted-foreground">Initials are fine.</p>
                ) : null}
              </div>
            )
          }
          if (field === "lastName") {
            const help = listFieldHelp(config, "lastName")
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{listFieldLabel(config, "lastName")}</p>
                <Input
                  id={
                    options?.cardIndex != null
                      ? `${id}-card-${options.cardIndex}-last`
                      : undefined
                  }
                  value={person.lastName ?? ""}
                  disabled={disabled}
                  className="min-h-11"
                  onChange={(event) =>
                    setPerson({ ...person, lastName: event.target.value })
                  }
                />
                {help ? (
                  <p className="text-xs text-muted-foreground">{help}</p>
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
            if (passedAway) {
              if (personFields.includes("deathYear")) return null
              return renderDeathDate(person, setPerson, fieldIdPrefix)
            }
            return (
              <PersonAgeField
                key={field}
                id={`${fieldIdPrefix}-age`}
                label={listFieldLabel(config, "age")}
                age={person.age}
                disabled={disabled}
                onAgeChange={(age) => setPerson(applyPersonAge(person, age))}
              />
            )
          }
          if (field === "deathYear") {
            if (!passedAway) return null
            return renderDeathDate(person, setPerson, fieldIdPrefix)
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
            const hasFrom = personFields.includes("fromYear")
            const hasTo = personFields.includes("toYear")
            if (hasFrom && hasTo && field === "toYear") return null
            if (hasFrom && hasTo) {
              return (
                <PersonYearRangeField
                  key="from-to"
                  id={`${fieldIdPrefix}-from-to`}
                  startLabel={listFieldLabel(config, "fromYear")}
                  endLabel={listFieldLabel(config, "toYear")}
                  fromYear={person.fromYear}
                  toYear={person.toYear}
                  disabled={disabled}
                  onChange={(next) => {
                    let updated = applyPersonYear(person, "fromYear", next.fromYear)
                    updated = applyPersonYear(updated, "toYear", next.toYear)
                    setPerson(updated)
                  }}
                />
              )
            }
            const year = field === "fromYear" ? person.fromYear : person.toYear
            return (
              <PersonYearField
                key={field}
                id={`${fieldIdPrefix}-${field}`}
                label={listFieldLabel(config, field)}
                year={year}
                disabled={disabled}
                onYearChange={(nextYear) => setPerson(applyPersonYear(person, field, nextYear))}
              />
            )
          }
          if (field === "phone" || field === "role" || field === "organisation") {
            return (
              <div key={field} className="space-y-1.5">
                <p className="text-sm font-medium">{listFieldLabel(config, field)}</p>
                <Input
                  id={
                    options?.cardIndex != null
                      ? `${fieldIdPrefix}-${field}`
                      : undefined
                  }
                  type={field === "phone" ? "tel" : "text"}
                  value={person[field] ?? ""}
                  disabled={disabled}
                  className="min-h-11"
                  onChange={(event) =>
                    setPerson({ ...person, [field]: event.target.value })
                  }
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
    const withRelationship = {
      ...next,
      relationship: presetsList[index]?.relationship ?? next.relationship,
    }
    base[index] = serializePersonListEntry(withRelationship)
    onChange(base)
  }

  function renderHistoryFields(
    history: HistoryListEntry,
    setHistory: (next: HistoryListEntry) => void,
    cardIndex?: number
  ) {
    return (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{listFieldLabel(config, "what")}</p>
          <Input
            id={cardIndex != null ? `${id}-card-${cardIndex}-first` : undefined}
            value={history.what ?? ""}
            disabled={disabled}
            className="min-h-11"
            onChange={(event) => setHistory({ ...history, what: event.target.value })}
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <HistoryWhenField
            id={cardIndex != null ? `${id}-card-${cardIndex}-when` : `${id}-when`}
            label={listFieldLabel(config, "when")}
            value={history.when ?? ""}
            clientDateOfBirth={clientDateOfBirth}
            onChange={(when) => setHistory({ ...history, when })}
          />
        </div>
      </div>
    )
  }

  function removeConfirmDialog() {
    const title =
      mode === "person" ? "Remove this person?" : "Remove this entry?"
    const description =
      mode === "person"
        ? "They'll be removed from this list."
        : "This entry will be removed from the list."
    return (
      <ConfirmDialog
        open={confirmRemoveIndex != null}
        onOpenChange={(open) => {
          if (!open) setConfirmRemoveIndex(null)
        }}
        title={title}
        description={description}
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmRemoveIndex != null) removeCardAt(confirmRemoveIndex)
        }}
        tone="destructive"
      />
    )
  }

  if (usePresets && presets) {
    const seeded = presetPersonListAnswers(config)
    const rows =
      values.length >= presets.length
        ? values
        : seeded.map((raw, i) => values[i] ?? raw)
    return (
      <div className={cn(useCards ? "space-y-3" : "space-y-3")} id={id}>
        {presets.map((preset, index) => {
          const person =
            parsePersonListEntry(rows[index] ?? "", config, { keepTyping: true }) ?? {
              relationship: preset.relationship,
            }
          return (
            <div
              key={`${id}-preset-${preset.relationship}-${index}`}
              className={cn(
                useCards
                  ? "space-y-3 rounded-lg border bg-card p-4"
                  : "space-y-3 rounded-md border p-3",
                error && "border-destructive"
              )}
            >
              <p className="text-sm font-semibold">
                {useCards
                  ? listCardTitle("person", person, config, index, {
                      presetTitle: preset.title,
                    })
                  : preset.title}
              </p>
              {renderPersonFieldsFor(
                person,
                (next) => updatePresetEntry(index, next),
                `${id}-preset-${index}`,
                { hideRelationship: true, cardIndex: useCards ? index : undefined }
              )}
            </div>
          )
        })}
      </div>
    )
  }

  if (useCards) {
    return (
      <div className="space-y-3" id={id}>
        {values.map((raw, index) => {
          if (mode === "person") {
            const person = readPersonCard(raw)
            const seedTitle = readListCardSeedTitle(raw)
            const showSeedHint =
              showConditionHint && index === 0 && Boolean(seedTitle)
            return (
              <div
                key={`${id}-card-${index}`}
                className={cn(
                  "space-y-3 rounded-lg border bg-card p-4",
                  error && "border-destructive"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {listCardTitle("person", person, config, index, {
                      seedTitle,
                    })}
                  </p>
                  {!disabled ? (
                    <button
                      type="button"
                      className="text-sm text-muted-foreground underline-offset-4 hover:text-destructive hover:underline"
                      onClick={() => requestRemoveCard(index)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                {showSeedHint ? (
                  <p className="text-xs text-muted-foreground">
                    {CONDITION_PREFILL_HINT}
                  </p>
                ) : null}
                {renderPersonFieldsFor(
                  person,
                  (next) => updateCard(index, next),
                  `${id}-card-${index}`,
                  { cardIndex: index }
                )}
              </div>
            )
          }
          const history = readHistoryCard(raw)
          return (
            <div
              key={`${id}-card-${index}`}
              className={cn(
                "space-y-3 rounded-lg border bg-card p-4",
                error && "border-destructive"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {listCardTitle("history", history, config, index)}
                </p>
                {!disabled ? (
                  <button
                    type="button"
                    className="text-sm text-muted-foreground underline-offset-4 hover:text-destructive hover:underline"
                    onClick={() => requestRemoveCard(index)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              {renderHistoryFields(history, (next) => updateCard(index, next), index)}
            </div>
          )
        })}

        {!disabled && allowAdd ? (
          <div className="space-y-1">
            <button
              type="button"
              disabled={addBlocked}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-dashed px-3 text-sm disabled:opacity-50"
              onClick={startAdd}
            >
              {addButtonText}
            </button>
            {addBlocked ? (
              <button
                type="button"
                className="min-h-11 w-full text-left text-sm text-muted-foreground underline-offset-4 hover:underline"
                onClick={focusFirstEmptyKeyField}
              >
                {requiredForAddHint(mode, config)}
              </button>
            ) : null}
          </div>
        ) : null}

        {removeConfirmDialog()}
      </div>
    )
  }

  const personNumber = openIndex == null ? 0 : Math.min(openIndex, values.length) + 1

  return (
    <div className="space-y-2" id={id}>
      {values.map((raw, index) =>
        openIndex === index ? null : collapsedLine(raw, index)
      )}

      {openIndex != null ? (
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
          {mode === "person" ? renderPersonFields() : renderHistoryFields(draft as HistoryListEntry, setDraft)}
          {!disabled ? (
            <Button type="button" className="min-h-11 w-full" onClick={commitOpen}>
              Done
            </Button>
          ) : null}
        </div>
      ) : null}

      {!disabled && allowAdd && openIndex == null ? (
        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-dashed px-3 text-sm"
          onClick={startAdd}
        >
          {addButtonText}
        </button>
      ) : null}
    </div>
  )
}
