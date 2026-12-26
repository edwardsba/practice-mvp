/**
 * Person-list and history-list entry parsing, and the shared "in person" option.
 * Pure — no database.
 */

import { formatFlexibleDate } from "@/lib/dates/format"
import { isPartialDate } from "@/lib/dates/partial-date"

export const IN_PERSON_VALUE = "in_person"
export const IN_PERSON_LABEL = "I'd rather talk about it in person"

export const PERSON_LIST_FIELD_KEYS = [
  "firstName",
  "lastName",
  "age",
  "relationship",
  "livesWith",
  "fromYear",
  "toYear",
  "howEnded",
  "passedAway",
  "deathYear",
  "phone",
  "role",
  "organisation",
] as const

export type PersonListFieldKey = (typeof PERSON_LIST_FIELD_KEYS)[number]

export const HISTORY_LIST_FIELD_KEYS = ["what", "when"] as const
export type HistoryListFieldKey = (typeof HISTORY_LIST_FIELD_KEYS)[number]

export type FormListFieldLabelKey = PersonListFieldKey | HistoryListFieldKey

export type FormListChoice = {
  label: string
  value: string
}

/** Default field labels when the definition omits `labels`. */
export const DEFAULT_LIST_FIELD_LABELS: Record<FormListFieldLabelKey, string> = {
  firstName: "First name",
  lastName: "Last name",
  age: "Age",
  relationship: "Relationship",
  livesWith: "Lives with you?",
  fromYear: "From year",
  toYear: "To year",
  howEnded: "How it ended",
  passedAway: "Passed away",
  deathYear: "Year they passed away (if you know)",
  phone: "Phone",
  role: "Role",
  organisation: "Organisation",
  what: "What",
  when: "When",
}

/** Fixed person_list row seeded from the definition (relationship preset, open panel). */
export type FormListPresetEntry = {
  relationship: string
  title: string
}

/** When-condition for CP-11 helpful pre-fills / seedEntry (client forms). */
export type FormListConditionWhen = {
  key: string
  in: string[]
}

/** Prefill an unanswered element from an earlier answer (CP-11). */
export type FormListPrefill = {
  when: FormListConditionWhen
  value: string
}

/** Seed a first empty person_list card when a condition becomes true (CP-11). */
export type FormListSeedEntry = {
  when: FormListConditionWhen
  title: string
}

/** Config for person_list / history_list, and checkbox exclusiveValues. */
export type FormListConfig = {
  /** Dashed "+ Add …" button label. Optional when allowAdd is false. */
  addButtonLabel?: string
  /**
   * Noun for an untitled card on client forms (CP-7), e.g. "Child" → "Child 2".
   * Defaults to "Person" / "Entry".
   */
  itemNoun?: string
  /**
   * person_list: which fields each entry shows, from the fixed set.
   * history_list: ignored (always what + when).
   */
  fields?: PersonListFieldKey[]
  /** Choices for the relationship radio (person_list). */
  relationshipChoices?: FormListChoice[]
  /** Choices for howEnded (person_list). */
  howEndedChoices?: FormListChoice[]
  /** Optional field labels (client vs practitioner wording). Unknown keys dropped. */
  labels?: Partial<Record<FormListFieldLabelKey, string>>
  /** Optional muted help under a field (e.g. firstName "If you know it"). */
  helps?: Partial<Record<FormListFieldLabelKey, string>>
  /**
   * checkbox: values that clear all others when ticked, and are cleared when
   * any other value is ticked (e.g. `["none"]`, `["alone"]`).
   */
  exclusiveValues?: string[]
  /**
   * person_list: fixed entries shown as open sub-panels (no Remove, no Add when
   * allowAdd is false). Relationship is preset; title is the panel heading.
   */
  presetEntries?: FormListPresetEntry[]
  /** person_list: when false, hide the "+ Add" control. Default true. */
  allowAdd?: boolean
  /**
   * Any list question: most entries the list may hold.
   * At the limit the add button is hidden and the server refuses more.
   * A limit of one opens with its one card, with no number in the heading,
   * and can be cleared. An older answer already over the limit is kept and shown.
   */
  maxItems?: number
  /**
   * Client-form person_list: start with no card, only the "+ Add …" button.
   * Used by lists with no opening question, and by intake lists.
   */
  startEmpty?: boolean
  /**
   * Any element: when `when` becomes true and the element has no answer yet,
   * set it to `value` (CP-11). Never overwrites; never clears when the
   * condition stops.
   */
  prefill?: FormListPrefill
  /**
   * person_list: when `when` becomes true, the list is visible, and it has no
   * entries, add one empty card titled `title` (CP-7, CP-11).
   */
  seedEntry?: FormListSeedEntry
  /** short_text: restrict input to a whole number (numeric keypad + validation). */
  wholeNumber?: boolean
  /**
   * Client-form lists: fields the last card must have before "+ Add …" works.
   * Defaults to firstName (person) or what (history).
   */
  requiredForAdd?: string[]
  /**
   * Any element: custom message when a required answer is missing
   * (e.g. Agreement tick). Defaults to the shared missed-question wording.
   */
  requiredMessage?: string
}

/** Fields the last client-form card needs before another card can be added. */
export function requiredForAddFields(
  mode: "person" | "history",
  config: FormListConfig | null | undefined
): string[] {
  if (config?.requiredForAdd && config.requiredForAdd.length > 0) {
    return config.requiredForAdd
  }
  return mode === "history" ? ["what"] : ["firstName"]
}

function cardFieldValue(raw: string, field: string): string {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return ""
  }
  if (!isRecord(parsed)) return ""
  const value = parsed[field]
  if (typeof value === "string") return value.trim()
  if (typeof value === "number") return String(value)
  return ""
}

/** True when the last card has every requiredForAdd field filled. */
export function lastCardReadyForAdd(
  mode: "person" | "history",
  values: readonly string[],
  config: FormListConfig | null | undefined
): boolean {
  if (values.length === 0) return true
  const last = values[values.length - 1] ?? ""
  return requiredForAddFields(mode, config).every(
    (field) => cardFieldValue(last, field).length > 0
  )
}

export function firstEmptyRequiredForAddField(
  mode: "person" | "history",
  raw: string,
  config: FormListConfig | null | undefined
): string | null {
  for (const field of requiredForAddFields(mode, config)) {
    if (!cardFieldValue(raw, field)) return field
  }
  return null
}

export function requiredForAddHint(
  mode: "person" | "history",
  config: FormListConfig | null | undefined
): string {
  const fields = requiredForAddFields(mode, config)
  if (fields.includes("firstName") && fields.includes("phone")) {
    return "Fill in the name and phone first."
  }
  if (fields.includes("lastName") && !fields.includes("firstName")) {
    return "Fill in the last name first."
  }
  return "Fill in the name first."
}

/** True when a list card has no typed field values. */
export function isListCardCompletelyEmpty(
  mode: "person" | "history",
  raw: string,
  config: FormListConfig | null | undefined
): boolean {
  if (mode === "person") {
    const entry = parsePersonListEntry(raw, config)
    return entry == null
  }
  return parseHistoryListEntry(raw) == null
}

/** Empty card JSON kept in client form state until the client types something (CP-7). */
export const EMPTY_LIST_CARD_JSON = "{}"

/** Reserved key on a seeded empty card for its untitled heading (CP-11). */
export const LIST_CARD_SEED_TITLE_KEY = "__seedTitle"

/** Muted line under a CP-11 pre-fill or seeded card until the client touches it. */
export const CONDITION_PREFILL_HINT =
  "Filled in from your relationship status. Change it if it's not right."

/** Empty person_list card JSON carrying a seed title until the client types a name. */
export function seededListCardJson(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) return EMPTY_LIST_CARD_JSON
  return JSON.stringify({ [LIST_CARD_SEED_TITLE_KEY]: trimmed })
}

/** Read the CP-11 seed title from raw card JSON, if present. */
export function readListCardSeedTitle(raw: string): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (!isRecord(parsed)) return undefined
  const title = asTrimmedString(parsed[LIST_CARD_SEED_TITLE_KEY])
  return title
}

export type PersonListEntry = {
  firstName?: string
  lastName?: string
  age?: number
  relationship?: string
  livesWith?: "yes" | "no"
  fromYear?: number
  toYear?: number
  howEnded?: string
  /** Present only when ticked; missing otherwise. */
  passedAway?: true
  /** Year of death; kept only when passedAway is true. */
  deathYear?: number
  phone?: string
  role?: string
  organisation?: string
  /** Emergency contact this card was pre-filled from. Not shown. */
  contactId?: string
}

export type HistoryListEntry = {
  what?: string
  when?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function asTrimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/** Keep the text exactly as typed, including spaces. Empty string is omitted. */
function asTypedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  return value.length > 0 ? value : undefined
}

function blankText(value: string | undefined): boolean {
  return value == null || value.trim().length === 0
}

export type ListParseOptions = {
  /** Keep free-text fields exactly as typed while a card is being edited. */
  keepTyping?: boolean
}

function asIntInRange(value: unknown, min: number, max: number): number | undefined {
  if (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max) {
    return value
  }
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value)
    if (Number.isInteger(n) && n >= min && n <= max) return n
  }
  return undefined
}

function choiceValue(
  value: unknown,
  choices: readonly FormListChoice[] | undefined
): string | undefined {
  const raw = asTrimmedString(value)
  if (!raw) return undefined
  if (!choices || choices.length === 0) return raw
  return choices.some((c) => c.value === raw) ? raw : undefined
}

function choiceLabel(
  value: string | undefined,
  choices: readonly FormListChoice[] | undefined
): string | undefined {
  if (!value) return undefined
  return choices?.find((c) => c.value === value)?.label ?? value
}

const LABEL_KEYS = new Set<string>([
  ...(PERSON_LIST_FIELD_KEYS as readonly string[]),
  ...(HISTORY_LIST_FIELD_KEYS as readonly string[]),
])

/** Current calendar year (for deathYear upper bound). */
export function currentCalendarYear(now: Date = new Date()): number {
  return now.getFullYear()
}

/** Label for a list field: definition override, else the shared default. */
export function listFieldLabel(
  config: FormListConfig | null | undefined,
  key: FormListFieldLabelKey
): string {
  const custom = config?.labels?.[key]
  if (typeof custom === "string" && custom.trim()) return custom.trim()
  return DEFAULT_LIST_FIELD_LABELS[key]
}

/** Person-list fields the form asks for, in the form's order. */
export function personListConfiguredFields(
  config: FormListConfig | null | undefined
): PersonListFieldKey[] {
  return (config?.fields ?? [...PERSON_LIST_FIELD_KEYS]).filter((key) =>
    (PERSON_LIST_FIELD_KEYS as readonly string[]).includes(key)
  )
}

/**
 * Fields the form shows for one person-list entry.
 * A field the form hides for that entry (death year when the person has not
 * passed away; age when a death year field is asked) is left out.
 * Preset cards hide relationship.
 */
export function personListFieldsShownForEntry(
  config: FormListConfig | null | undefined,
  entry: PersonListEntry,
  options?: { hideRelationship?: boolean }
): PersonListFieldKey[] {
  const fields = personListConfiguredFields(config)
  const passedAway = entry.passedAway === true
  const shown: PersonListFieldKey[] = []
  for (const field of fields) {
    if (field === "relationship" && options?.hideRelationship) continue
    if (field === "age") {
      if (passedAway) {
        if (!fields.includes("deathYear")) shown.push("deathYear")
      } else {
        shown.push("age")
      }
      continue
    }
    if (field === "deathYear") {
      if (passedAway) shown.push("deathYear")
      continue
    }
    shown.push(field)
  }
  return shown
}

/** History-list fields the form asks for, in the form's order. */
export function historyListFieldsShown(): HistoryListFieldKey[] {
  return [...HISTORY_LIST_FIELD_KEYS]
}

/** Noun used for an untitled list entry ("Contact", "Person", "Entry"). */
export function listItemNoun(
  mode: "person" | "history",
  config: FormListConfig | null | undefined
): string {
  return (
    (typeof config?.itemNoun === "string" && config.itemNoun.trim()) ||
    (mode === "person" ? "Person" : "Entry")
  )
}

/** Choice label for a stored list value, else the stored value. */
export function listChoiceLabel(
  value: string | undefined,
  choices: readonly FormListChoice[] | undefined
): string | undefined {
  return choiceLabel(value, choices)
}

export function listFieldHelp(
  config: FormListConfig | null | undefined,
  key: FormListFieldLabelKey
): string | null {
  const custom = config?.helps?.[key]
  if (typeof custom === "string" && custom.trim()) return custom.trim()
  return null
}

/** Card / collapsed title from first + last (last alone if no first). */
export function personListDisplayName(entry: {
  firstName?: string | null
  lastName?: string | null
}): string {
  return [entry.firstName?.trim(), entry.lastName?.trim()]
    .filter(Boolean)
    .join(" ")
}

/**
 * Tick or untick passedAway. Age is kept when ticked (label becomes
 * "Age when they passed away" in the editor). Unticking clears deathYear.
 */
export function setPersonPassedAway(entry: PersonListEntry, passedAway: boolean): PersonListEntry {
  const next = { ...entry }
  if (passedAway) {
    next.passedAway = true
  } else {
    delete next.passedAway
    delete next.deathYear
  }
  return next
}

/** Collapsed "passed away …" phrase for the one-line summary. */
export function formatPassedAwayPhrase(entry: PersonListEntry): string {
  const year = entry.deathYear
  const age = entry.age
  if (year != null && age != null) return `passed away in ${year} aged ${age}`
  if (age != null) return `passed away aged ${age}`
  if (year != null) return `passed away in ${year}`
  return "passed away"
}

/** Parse one person_list JSON string; drop unknown keys and bad values. */
export function parsePersonListEntry(
  raw: string,
  config: FormListConfig | null | undefined,
  options?: ListParseOptions
): PersonListEntry | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(parsed)) return null

  const fields = new Set(
    (config?.fields ?? PERSON_LIST_FIELD_KEYS).filter((key) =>
      (PERSON_LIST_FIELD_KEYS as readonly string[]).includes(key)
    )
  )
  const entry: PersonListEntry = {}
  const keepTyping = options?.keepTyping === true
  const textField = keepTyping ? asTypedString : asTrimmedString

  if (fields.has("firstName")) {
    const firstName = textField(parsed.firstName)
    if (firstName) entry.firstName = firstName
  }
  if (fields.has("lastName")) {
    const lastName = textField(parsed.lastName)
    if (lastName) entry.lastName = lastName
  }
  if (fields.has("passedAway") && parsed.passedAway === true) {
    entry.passedAway = true
  }
  if (fields.has("age")) {
    const age = asIntInRange(parsed.age, 0, 120)
    if (age !== undefined) entry.age = age
  }
  if (fields.has("deathYear") && entry.passedAway === true) {
    const deathYear = asIntInRange(parsed.deathYear, 1900, currentCalendarYear())
    if (deathYear !== undefined) entry.deathYear = deathYear
  }
  if (fields.has("relationship")) {
    const relationship = choiceValue(parsed.relationship, config?.relationshipChoices)
    if (relationship) entry.relationship = relationship
  } else if (config?.presetEntries?.length) {
    // Preset rows store relationship even when the field isn't asked.
    const raw = asTrimmedString(parsed.relationship)
    if (raw && config.presetEntries.some((p) => p.relationship === raw)) {
      entry.relationship = raw
    }
  }
  if (fields.has("livesWith")) {
    const livesWith = asTrimmedString(parsed.livesWith)
    if (livesWith === "yes" || livesWith === "no") entry.livesWith = livesWith
  }
  if (fields.has("fromYear")) {
    const fromYear = asIntInRange(parsed.fromYear, 1000, 9999)
    if (fromYear !== undefined) entry.fromYear = fromYear
  }
  if (fields.has("toYear")) {
    const toYear = asIntInRange(parsed.toYear, 1000, 9999)
    if (toYear !== undefined) entry.toYear = toYear
  }
  if (fields.has("howEnded")) {
    const howEnded = choiceValue(parsed.howEnded, config?.howEndedChoices)
    if (howEnded) entry.howEnded = howEnded
  }
  if (fields.has("phone")) {
    const phone = textField(parsed.phone)
    if (phone) entry.phone = phone
  }
  if (fields.has("role")) {
    const role = textField(parsed.role)
    if (role) entry.role = role
  }
  if (fields.has("organisation")) {
    const organisation = textField(parsed.organisation)
    if (organisation) entry.organisation = organisation
  }
  const contactId = asTrimmedString(parsed.contactId)
  if (contactId) entry.contactId = contactId

  if (keepTyping) {
    const hasText = [
      entry.firstName,
      entry.lastName,
      entry.phone,
      entry.role,
      entry.organisation,
    ].some((value) => typeof value === "string" && value.length > 0)
    if (isPersonEntryBlank(entry) && !hasText) return null
    return entry
  }
  return isPersonEntryBlank(entry) ? null : entry
}

export function isPersonEntryBlank(entry: PersonListEntry): boolean {
  return (
    blankText(entry.firstName) &&
    blankText(entry.lastName) &&
    entry.age == null &&
    blankText(entry.relationship) &&
    entry.livesWith == null &&
    entry.fromYear == null &&
    entry.toYear == null &&
    blankText(entry.howEnded) &&
    entry.passedAway !== true &&
    entry.deathYear == null &&
    blankText(entry.phone) &&
    blankText(entry.role) &&
    blankText(entry.organisation)
  )
}

/** Parse one history_list JSON string; drop unknown keys and blank entries. */
export function parseHistoryListEntry(
  raw: string,
  options?: ListParseOptions
): HistoryListEntry | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(parsed)) return null
  const entry: HistoryListEntry = {}
  const keepTyping = options?.keepTyping === true
  const textField = keepTyping ? asTypedString : asTrimmedString
  const what = textField(parsed.what)
  const when = textField(parsed.when)
  if (what) entry.what = what
  if (when) entry.when = when
  if (keepTyping) {
    const hasText =
      (typeof entry.what === "string" && entry.what.length > 0) ||
      (typeof entry.when === "string" && entry.when.length > 0)
    if (isHistoryEntryBlank(entry) && !hasText) return null
    return entry
  }
  return entry.what == null && entry.when == null ? null : entry
}

export function isHistoryEntryBlank(entry: HistoryListEntry): boolean {
  return blankText(entry.what) && blankText(entry.when)
}

export function serializePersonListEntry(entry: PersonListEntry): string {
  return JSON.stringify(entry)
}

export function serializeHistoryListEntry(entry: HistoryListEntry): string {
  return JSON.stringify(entry)
}

/** Drop blank / invalid person_list JSON strings; re-serialize cleaned entries. */
export function cleanPersonListValues(
  values: string[] | undefined,
  config: FormListConfig | null | undefined
): string[] {
  if (!values) return []
  const out: string[] = []
  for (const raw of values) {
    if (typeof raw !== "string" || !raw.trim()) continue
    const entry = parsePersonListEntry(raw, config)
    if (entry) out.push(serializePersonListEntry(entry))
  }
  return out
}

export function cleanHistoryListValues(values: string[] | undefined): string[] {
  if (!values) return []
  const out: string[] = []
  for (const raw of values) {
    if (typeof raw !== "string" || !raw.trim()) continue
    const entry = parseHistoryListEntry(raw)
    if (entry) out.push(serializeHistoryListEntry(entry))
  }
  return out
}

/** The list's maxItems when it is a whole number of at least 1. */
export function listMaxItems(
  config: FormListConfig | null | undefined
): number | null {
  const max = config?.maxItems
  if (typeof max !== "number" || !Number.isInteger(max) || max < 1) return null
  return max
}

/** True when the list is already at its maxItems limit. */
export function listAtItemLimit(
  count: number,
  config: FormListConfig | null | undefined
): boolean {
  const max = listMaxItems(config)
  return max != null && count >= max
}

/** Who reads the collapsed person line — livesWith wording differs. */
export type PersonListAudience = "client" | "readonly"

/** Collapsed person line: name, then muted facts joined with " · ". */
export function formatPersonListEntryLine(
  entry: PersonListEntry,
  config: FormListConfig | null | undefined,
  audience: PersonListAudience = "readonly"
): { name: string; details: string } {
  const name = personListDisplayName(entry) || "Unnamed"
  const bits: string[] = []
  if (entry.passedAway !== true && entry.age != null) bits.push(String(entry.age))
  const relationship = choiceLabel(entry.relationship, config?.relationshipChoices)
  if (relationship) bits.push(relationship)
  if (entry.passedAway === true) bits.push(formatPassedAwayPhrase(entry))
  if (entry.livesWith === "yes") {
    bits.push(audience === "client" ? "lives with you" : "lives with client")
  }
  if (entry.livesWith === "no") {
    bits.push(audience === "client" ? "doesn't live with you" : "doesn't live with client")
  }
  if (entry.fromYear != null && entry.toYear != null) {
    bits.push(`${entry.fromYear}–${entry.toYear}`)
  } else if (entry.fromYear != null) {
    bits.push(`since ${entry.fromYear}`)
  } else if (entry.toYear != null) {
    bits.push(`until ${entry.toYear}`)
  }
  const howEnded = choiceLabel(entry.howEnded, config?.howEndedChoices)
  if (howEnded) bits.push(howEnded)
  if (entry.role) bits.push(entry.role)
  if (entry.organisation) bits.push(entry.organisation)
  if (entry.phone) bits.push(entry.phone)
  return { name, details: bits.join(" · ") }
}

/** Collapsed history line: "Depression · from about age 25". */
export function formatHistoryListEntryLine(entry: HistoryListEntry): string {
  const what = entry.what?.trim() || "Untitled"
  const when = entry.when?.trim()
  if (!when) return what
  const shown = isPartialDate(when) ? formatFlexibleDate(when) || when : when
  return `${what} · from ${shown}`
}

/**
 * "+ Add a parent or carer" → "+ Add another parent or carer" once the list
 * already has an entry.
 */
export function addAnotherListButtonLabel(addButtonLabel: string): string {
  const trimmed = addButtonLabel.trim()
  if (/^\+\s*Add another\b/i.test(trimmed)) return trimmed
  if (/^\+\s*Add an\b/i.test(trimmed)) {
    return trimmed.replace(/^\+\s*Add an\b/i, "+ Add another")
  }
  if (/^\+\s*Add a\b/i.test(trimmed)) {
    return trimmed.replace(/^\+\s*Add a\b/i, "+ Add another")
  }
  if (/^\+\s*Add\b/i.test(trimmed)) {
    return trimmed.replace(/^\+\s*Add\b/i, "+ Add another")
  }
  return trimmed
}

/**
 * Card title on client forms (CP-7): typed name / "what", else itemNoun + number;
 * preset cards always use their preset title; CP-11 seed title until a name is typed.
 */
export function listCardTitle(
  mode: "person" | "history",
  entry: PersonListEntry | HistoryListEntry | null | undefined,
  config: FormListConfig | null | undefined,
  index: number,
  options?: { presetTitle?: string; seedTitle?: string; omitNumber?: boolean }
): string {
  if (options?.presetTitle?.trim()) return options.presetTitle.trim()
  if (mode === "person") {
    const name = entry
      ? personListDisplayName(entry as PersonListEntry)
      : ""
    if (name) return name
  } else {
    const what = (entry as HistoryListEntry | undefined)?.what?.trim()
    if (what) return what
  }
  if (options?.seedTitle?.trim()) return options.seedTitle.trim()
  if (options?.omitNumber) return listItemNoun(mode, config)
  return `${listItemNoun(mode, config)} ${index + 1}`
}

/**
 * Whether a list card has anything typed (for remove-with-confirm, CP-7 / PN-4).
 * Preset relationship alone does not count. CP-11 seed-title-only cards do not count.
 */
export function listCardHasTypedContent(
  mode: "person" | "history",
  raw: string,
  config: FormListConfig | null | undefined
): boolean {
  if (mode === "person") {
    const entry = parsePersonListEntry(raw, config)
    if (!entry) {
      // Empty "{}" or relationship-only / seed-title-only without other fields.
      if (!raw.trim() || raw.trim() === EMPTY_LIST_CARD_JSON) return false
      if (readListCardSeedTitle(raw)) {
        let parsed: unknown
        try {
          parsed = JSON.parse(raw)
        } catch {
          return false
        }
        if (!isRecord(parsed)) return false
        const keys = Object.keys(parsed).filter((key) => key !== LIST_CARD_SEED_TITLE_KEY)
        return keys.length > 0
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        return false
      }
      if (!isRecord(parsed)) return false
      const seedOnly =
        Object.keys(parsed).length === 1 && typeof parsed.relationship === "string"
      return !seedOnly
    }
    const withoutPresetRelationship: PersonListEntry = { ...entry }
    if (config?.presetEntries?.length) {
      delete withoutPresetRelationship.relationship
    }
    return !isPersonEntryBlank(withoutPresetRelationship)
  }
  const entry = parseHistoryListEntry(raw)
  return entry != null && !isHistoryEntryBlank(entry)
}

/**
 * Person list answered (CP-10): every card has a first name or initials.
 * An empty auto-added card leaves the page unanswered.
 */
export function personListEntriesAnswered(
  values: string[] | undefined,
  config: FormListConfig | null | undefined
): boolean {
  if (config?.presetEntries?.length) {
    return personListPresetsAnswered(values, config)
  }
  if (!values || values.length === 0) return false
  for (const raw of values) {
    const entry = parsePersonListEntry(raw, config)
    if (!entry || !personListDisplayName(entry)) return false
  }
  return true
}

/**
 * History list answered (CP-10): every card has "What was it?" filled in.
 */
export function historyListEntriesAnswered(values: string[] | undefined): boolean {
  if (!values || values.length === 0) return false
  for (const raw of values) {
    const entry = parseHistoryListEntry(raw)
    if (!entry?.what?.trim()) return false
  }
  return true
}

function parseConditionWhen(value: unknown): FormListConditionWhen | null {
  if (!isRecord(value)) return null
  const key = asTrimmedString(value.key)
  if (!key) return null
  if (!Array.isArray(value.in) || value.in.length === 0) return null
  if (!value.in.every((item) => typeof item === "string" && item.trim().length > 0)) {
    return null
  }
  return { key, in: value.in.map((item) => (item as string).trim()) }
}

export function parseFormListConfig(value: unknown): FormListConfig | null {
  if (!isRecord(value)) return null
  const addButtonLabel = asTrimmedString(value.addButtonLabel)
  const itemNoun = asTrimmedString(value.itemNoun)

  const config: FormListConfig = {}
  if (addButtonLabel) config.addButtonLabel = addButtonLabel
  if (itemNoun) config.itemNoun = itemNoun

  if (Array.isArray(value.fields)) {
    const fields = value.fields.filter(
      (key): key is PersonListFieldKey =>
        typeof key === "string" && (PERSON_LIST_FIELD_KEYS as readonly string[]).includes(key)
    )
    if (fields.length > 0) config.fields = fields
  }

  if (Array.isArray(value.relationshipChoices)) {
    const choices = value.relationshipChoices
      .map((item) => {
        if (!isRecord(item)) return null
        const label = asTrimmedString(item.label)
        const choiceVal = asTrimmedString(item.value)
        if (!label || !choiceVal) return null
        return { label, value: choiceVal }
      })
      .filter((item): item is FormListChoice => item != null)
    if (choices.length > 0) config.relationshipChoices = choices
  }

  if (Array.isArray(value.howEndedChoices)) {
    const choices = value.howEndedChoices
      .map((item) => {
        if (!isRecord(item)) return null
        const label = asTrimmedString(item.label)
        const choiceVal = asTrimmedString(item.value)
        if (!label || !choiceVal) return null
        return { label, value: choiceVal }
      })
      .filter((item): item is FormListChoice => item != null)
    if (choices.length > 0) config.howEndedChoices = choices
  }

  if (isRecord(value.labels)) {
    const labels: Partial<Record<FormListFieldLabelKey, string>> = {}
    for (const [key, label] of Object.entries(value.labels)) {
      if (!LABEL_KEYS.has(key)) continue
      if (typeof label !== "string") continue
      const trimmed = label.trim()
      if (!trimmed) continue
      labels[key as FormListFieldLabelKey] = trimmed
    }
    if (Object.keys(labels).length > 0) config.labels = labels
  }

  if (Array.isArray(value.exclusiveValues)) {
    const exclusiveValues = value.exclusiveValues
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.length > 0)
    if (exclusiveValues.length > 0) config.exclusiveValues = exclusiveValues
  }

  if (Array.isArray(value.presetEntries)) {
    const presetEntries = value.presetEntries
      .map((item) => {
        if (!isRecord(item)) return null
        const relationship = asTrimmedString(item.relationship)
        const title = asTrimmedString(item.title)
        if (!relationship || !title) return null
        return { relationship, title }
      })
      .filter((item): item is FormListPresetEntry => item != null)
    if (presetEntries.length > 0) config.presetEntries = presetEntries
  }

  if (value.allowAdd === false) config.allowAdd = false
  if (value.allowAdd === true) config.allowAdd = true
  if (value.startEmpty === true) config.startEmpty = true
  if (
    typeof value.maxItems === "number" &&
    Number.isInteger(value.maxItems) &&
    value.maxItems >= 1
  ) {
    config.maxItems = value.maxItems
  }
  if (Array.isArray(value.requiredForAdd)) {
    const requiredForAdd = value.requiredForAdd
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
    if (requiredForAdd.length > 0) config.requiredForAdd = requiredForAdd
  }

  if (isRecord(value.prefill)) {
    const when = parseConditionWhen(value.prefill.when)
    const prefillValue = asTrimmedString(value.prefill.value)
    if (when && prefillValue) {
      config.prefill = { when, value: prefillValue }
    }
  }

  if (isRecord(value.seedEntry)) {
    const when = parseConditionWhen(value.seedEntry.when)
    const title = asTrimmedString(value.seedEntry.title)
    if (when && title) {
      config.seedEntry = { when, title }
    }
  }

  if (value.wholeNumber === true) config.wholeNumber = true

  const requiredMessage = asTrimmedString(value.requiredMessage)
  if (requiredMessage) config.requiredMessage = requiredMessage

  // Need at least one meaningful field so empty objects don't become configs.
  if (
    !config.addButtonLabel &&
    !config.itemNoun &&
    !config.fields &&
    !config.relationshipChoices &&
    !config.howEndedChoices &&
    !config.labels &&
    !config.exclusiveValues &&
    !config.presetEntries &&
    config.allowAdd === undefined &&
    config.startEmpty !== true &&
    config.maxItems == null &&
    !config.requiredForAdd &&
    !config.prefill &&
    !config.seedEntry &&
    config.wholeNumber !== true &&
    !config.requiredMessage
  ) {
    return null
  }

  return config
}

/**
 * Toggle a checkbox value with exclusiveValues semantics.
 * Ticking an exclusive value clears the others; ticking any other clears exclusives.
 * When `inPersonIsExclusive` is true, `in_person` behaves as an exclusive value.
 */
export function toggleExclusiveCheckboxValues(
  current: string[],
  toggledValue: string,
  exclusiveValues: readonly string[] = [],
  inPersonIsExclusive = false
): string[] {
  const exclusive = new Set(exclusiveValues)
  if (inPersonIsExclusive) exclusive.add(IN_PERSON_VALUE)

  const selected = new Set(current.filter((v) => v.trim().length > 0))
  if (selected.has(toggledValue)) {
    selected.delete(toggledValue)
    return [...selected]
  }

  if (exclusive.has(toggledValue)) {
    return [toggledValue]
  }

  for (const value of exclusive) selected.delete(value)
  selected.add(toggledValue)
  return [...selected]
}

/** Seed person_list answers from presetEntries (relationship only). */
export function presetPersonListAnswers(
  config: FormListConfig | null | undefined
): string[] {
  const presets = config?.presetEntries
  if (!presets || presets.length === 0) return []
  return presets.map((preset) =>
    serializePersonListEntry({ relationship: preset.relationship })
  )
}

/**
 * Whether every preset person_list entry has a first name.
 * Used so relationship-only seeds do not count as answered.
 */
export function personListPresetsAnswered(
  values: string[] | undefined,
  config: FormListConfig | null | undefined
): boolean {
  const presets = config?.presetEntries
  if (!presets || presets.length === 0) {
    return cleanPersonListValues(values, config).length > 0
  }
  if (!values || values.length < presets.length) return false
  for (let i = 0; i < presets.length; i++) {
    const entry = parsePersonListEntry(values[i] ?? "", config)
    if (!entry || !personListDisplayName(entry)) return false
  }
  return true
}
