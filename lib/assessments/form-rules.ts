/**
 * Pure shared assessment form rules — no database, no UI.
 *
 * Answers shape: Record<elementKey, string[]>
 * - yes_no / radio / tick / short_text / long_text / date / month_year → one value
 * - checkbox / text_list / person_list / history_list → many values
 */

import {
  cleanHistoryListValues,
  cleanPersonListValues,
  historyListEntriesAnswered,
  IN_PERSON_LABEL,
  IN_PERSON_VALUE,
  listMaxItems,
  personListEntriesAnswered,
  presetPersonListAnswers,
  seededListCardJson,
  toggleExclusiveCheckboxValues,
  type FormListConfig,
  type FormListConditionWhen,
} from "@/lib/assessments/form-lists"
import {
  presentSectionLabels,
  UNGROUPED_SECTION_KEY,
} from "@/lib/assessments/section-presentation"
import { monthYearStored } from "@/lib/dates/month-year"
import { answerAtLeastOne, answerThis } from "@/lib/ui/message-words"

export type FormElementType =
  | "radio"
  | "yes_no"
  | "checkbox"
  | "tick"
  | "text_list"
  | "long_text"
  | "short_text"
  | "date"
  | "month_year"
  | "person_list"
  | "history_list"
  | "note"

/**
 * Show-when condition. Either:
 * - `in`: the referenced answer's value is one of these strings
 * - `list`: for a person_list / history_list answer, match entry fields
 *   (`any` = at least one entry matches; `none` = no entry matches)
 */
export type FormShowWhenListMatch = {
  any?: Record<string, unknown>
  none?: Record<string, unknown>
}

export type FormShowWhen = {
  key: string
  in?: string[]
  list?: FormShowWhenListMatch
}

export type FormOption = {
  label: string
  value: string
  displayOrder: number
  scoreValue?: number
  /** When true, new instances start with this option selected. */
  isDefaultSelection?: boolean
  /** When true, this option is the reporting baseline (not "noted"). */
  isReportingBaseline?: boolean
}

export type FormElement = {
  elementKey: string
  elementType: FormElementType
  questionText: string
  groupLabel: string | null
  subgroupLabel: string | null
  displayOrder: number
  isRequired: boolean
  parentElementKey: string | null
  showWhen: FormShowWhen | null
  requiredGroupKey: string | null
  helpText: string | null
  options: FormOption[]
  /**
   * When true on yes_no / radio / checkbox, append "I'd rather talk about it in person"
   * (value `in_person`). On checkbox it is exclusive with other ticks.
   * Optional so existing definitions stay valid.
   */
  allowInPerson?: boolean
  /** person_list / history_list / checkbox exclusiveValues config. */
  listConfig?: FormListConfig | null
  /**
   * When false, the element is retired. Results still load it so old answers
   * can show; numbering uses active elements only (AT-23). Default true.
   */
  isActive?: boolean
}

export {
  CONDITION_PREFILL_HINT,
  IN_PERSON_LABEL,
  IN_PERSON_VALUE,
  seededListCardJson,
} from "@/lib/assessments/form-lists"
export type { FormListConfig, FormListConditionWhen, FormListPrefill, FormListSeedEntry } from "@/lib/assessments/form-lists"

export type FormAnswers = Record<string, string[]>

export type FormValidationError = {
  elementKey: string
  message: string
}

export type FormResponseRow = {
  elementKey: string
  responseValue: string
  responseOrder: number | null
  scoreValue: number
}

export type {
  SectionStatus,
  SectionStatusKind,
} from "@/lib/section-status"
export {
  aggregateSectionStatus,
  itemStatus,
  progressChipAriaLabel,
  sectionProgressClass,
  statusPillLabel,
} from "@/lib/section-status"
import type { SectionStatus } from "@/lib/section-status"
import { aggregateSectionStatus } from "@/lib/section-status"

export const TICK_VALUE = "ticked"

/** Options shown for yes_no / radio / checkbox, including the optional in-person row last. */
export function optionsForElement(element: FormElement): FormOption[] {
  const options = element.options
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
  if (
    element.allowInPerson !== true ||
    (element.elementType !== "yes_no" &&
      element.elementType !== "radio" &&
      element.elementType !== "checkbox")
  ) {
    return options
  }
  if (options.some((o) => o.value === IN_PERSON_VALUE)) return options
  const lastOrder = options.reduce((max, o) => Math.max(max, o.displayOrder), 0)
  return [
    ...options,
    {
      label: IN_PERSON_LABEL,
      value: IN_PERSON_VALUE,
      displayOrder: lastOrder + 1,
      scoreValue: 0,
    },
  ]
}

export { toggleExclusiveCheckboxValues }

/** Letter before the first "." in a group label (e.g. "A" from "A. Reason…"). */
export function sectionLetter(groupLabel: string): string {
  if (!groupLabel) return "1"
  return presentSectionLabels([groupLabel]).sections[0]?.badge ?? "?"
}

/** Title after "A. " in a group label — or the full label when unnumbered. */
export function sectionTitle(groupLabel: string): string {
  if (!groupLabel) return ""
  return presentSectionLabels([groupLabel]).sections[0]?.title ?? groupLabel
}

function elementByKey(
  elements: FormElement[]
): Map<string, FormElement> {
  return new Map(elements.map((el) => [el.elementKey, el]))
}

function nonBlank(values: string[] | undefined): string[] {
  if (!values) return []
  return values.map((v) => v.trim()).filter((v) => v.length > 0)
}

/**
 * Whether an element has an answer for progress / validation.
 * Notes always count as answered (display-only). Person_list with presets
 * needs a first name on every preset entry.
 */
export function elementHasAnswer(
  element: FormElement,
  answers: FormAnswers
): boolean {
  const values = answers[element.elementKey]
  switch (element.elementType) {
    case "note":
      // Display-only — never counts as unanswered.
      return true
    case "checkbox":
    case "text_list":
      return nonBlank(values).length > 0
    case "person_list":
      // CP-10: every card needs a first name (empty auto-added card → unanswered).
      return personListEntriesAnswered(values, element.listConfig)
    case "history_list":
      // CP-10: every card needs "What was it?".
      return historyListEntriesAnswered(values)
    case "tick":
      return nonBlank(values).includes(TICK_VALUE)
    case "radio":
    case "yes_no":
    case "short_text":
    case "long_text":
    case "date":
    case "month_year":
      return nonBlank(values).length > 0
    default:
      return nonBlank(values).length > 0
  }
}

function hasAnswer(element: FormElement, answers: FormAnswers): boolean {
  return elementHasAnswer(element, answers)
}

function entryMatchesListFields(
  raw: string,
  match: Record<string, unknown>
): boolean {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return false
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false
  const entry = parsed as Record<string, unknown>
  for (const [field, expected] of Object.entries(match)) {
    if (entry[field] !== expected) return false
  }
  return true
}

function listHasMatchingEntry(
  values: string[],
  match: Record<string, unknown>
): boolean {
  return values.some((raw) => typeof raw === "string" && entryMatchesListFields(raw, match))
}

function showWhenHolds(
  condition: FormShowWhen,
  answers: FormAnswers,
  visible: Set<string>
): boolean {
  if (!visible.has(condition.key)) return false
  const values = answers[condition.key] ?? []

  if (condition.list) {
    if (condition.list.any) {
      return listHasMatchingEntry(values, condition.list.any)
    }
    if (condition.list.none) {
      return !listHasMatchingEntry(values, condition.list.none)
    }
    return false
  }

  if (condition.in && condition.in.length > 0) {
    return values.some((v) => condition.in!.includes(v))
  }

  return false
}

/** Whether a CP-11 when-condition holds (referenced key must be visible). */
function conditionWhenHolds(
  condition: FormListConditionWhen,
  answers: FormAnswers,
  visible: Set<string>
): boolean {
  return showWhenHolds({ key: condition.key, in: condition.in }, answers, visible)
}

/**
 * Latch + hint state for CP-11 helpful pre-fills on client forms.
 * Survives in the device draft like answers.
 */
export type ConditionPrefillState = {
  /** Element keys still showing the "Filled in from…" hint. */
  hintKeys: string[]
  /** Per element: whether its when-condition held on the last apply. */
  conditionHeld: Record<string, boolean>
}

export function emptyConditionPrefillState(): ConditionPrefillState {
  return { hintKeys: [], conditionHeld: {} }
}

export function dismissConditionPrefillHint(
  state: ConditionPrefillState,
  elementKey: string
): ConditionPrefillState {
  if (!state.hintKeys.includes(elementKey)) return state
  return {
    ...state,
    hintKeys: state.hintKeys.filter((key) => key !== elementKey),
  }
}

function elementAnswerValues(answers: FormAnswers, elementKey: string): string[] {
  return answers[elementKey] ?? []
}

function listHasAnyEntries(values: string[] | undefined): boolean {
  if (!values || values.length === 0) return false
  return values.some((raw) => typeof raw === "string" && raw.trim().length > 0)
}

/**
 * CP-11: when a list_config prefill/seedEntry condition rises false→true,
 * fill an unanswered element or seed an empty titled person_list card.
 * Never overwrites an existing answer; never clears when the condition stops.
 * Prefills run before seeds so a Yes can reveal the list in the same pass.
 */
export function applyConditionPrefills(
  elements: FormElement[],
  answers: FormAnswers,
  state: ConditionPrefillState = emptyConditionPrefillState()
): { answers: FormAnswers; state: ConditionPrefillState } {
  let nextAnswers: FormAnswers = answers
  const nextHeld: Record<string, boolean> = { ...state.conditionHeld }
  const hintSet = new Set(state.hintKeys)
  let answersMutated = false

  function ensureCopy() {
    if (!answersMutated) {
      nextAnswers = { ...nextAnswers }
      answersMutated = true
    }
  }

  // Pass 1: prefills (may reveal follow-up lists).
  for (const element of elements) {
    const prefill = element.listConfig?.prefill
    if (!prefill) continue
    const visible = visibleElementKeys(elements, nextAnswers)
    const held = conditionWhenHolds(prefill.when, nextAnswers, visible)
    const wasHeld = state.conditionHeld[element.elementKey] === true
    nextHeld[element.elementKey] = held
    if (!held || wasHeld) continue
    if (hasAnswer(element, nextAnswers)) continue
    ensureCopy()
    nextAnswers[element.elementKey] = [prefill.value]
    hintSet.add(element.elementKey)
  }

  // Pass 2: seedEntry on person_list (after prefills so visibility is current).
  // Latch only while when-condition holds AND the list is visible, so a later
  // "Yes" can still seed after Divorced was chosen while the list was hidden.
  for (const element of elements) {
    const seed = element.listConfig?.seedEntry
    if (!seed || element.elementType !== "person_list") continue
    const visible = visibleElementKeys(elements, nextAnswers)
    const whenHeld = conditionWhenHolds(seed.when, nextAnswers, visible)
    const held = whenHeld && visible.has(element.elementKey)
    const wasHeld = state.conditionHeld[element.elementKey] === true
    nextHeld[element.elementKey] = held
    if (!held || wasHeld) continue
    if (listHasAnyEntries(elementAnswerValues(nextAnswers, element.elementKey))) continue
    ensureCopy()
    nextAnswers[element.elementKey] = [seededListCardJson(seed.title)]
    hintSet.add(element.elementKey)
  }

  // Clear latches for elements that no longer declare prefill/seed.
  for (const key of Object.keys(nextHeld)) {
    const element = elements.find((el) => el.elementKey === key)
    if (!element?.listConfig?.prefill && !element?.listConfig?.seedEntry) {
      delete nextHeld[key]
    }
  }

  const nextHintKeys = [...hintSet]
  const heldUnchanged =
    Object.keys(nextHeld).length === Object.keys(state.conditionHeld).length &&
    Object.entries(nextHeld).every(([key, value]) => state.conditionHeld[key] === value)
  const hintsUnchanged =
    nextHintKeys.length === state.hintKeys.length &&
    nextHintKeys.every((key) => state.hintKeys.includes(key))

  if (!answersMutated && heldUnchanged && hintsUnchanged) {
    return { answers, state }
  }

  return {
    answers: nextAnswers,
    state: { hintKeys: nextHintKeys, conditionHeld: nextHeld },
  }
}

/** A subheading card shows only when at least one of its questions is visible (CP-9). */
export function subgroupCardHasVisibleQuestion(
  elements: readonly { elementKey: string }[],
  visible: ReadonlySet<string>
): boolean {
  return elements.some((element) => visible.has(element.elementKey))
}

/**
 * An element is visible when its parent (if any) is visible AND its show_when
 * condition holds (or is null). A hidden element's answers never count toward
 * show_when.
 */
export function visibleElementKeys(
  elements: FormElement[],
  answers: FormAnswers
): Set<string> {
  const byKey = elementByKey(elements)
  const visible = new Set<string>()
  const visiting = new Set<string>()

  function isVisible(elementKey: string): boolean {
    if (visible.has(elementKey)) return true
    if (visiting.has(elementKey)) return false

    const element = byKey.get(elementKey)
    if (!element) return false

    visiting.add(elementKey)

    if (element.parentElementKey) {
      if (!isVisible(element.parentElementKey)) {
        visiting.delete(elementKey)
        return false
      }
    }

    if (element.showWhen) {
      // Parent of the referenced key must already be evaluated via recursion
      // when we check visibility of the referenced element itself.
      if (!isVisible(element.showWhen.key)) {
        visiting.delete(elementKey)
        return false
      }
      // Temporarily treat the referenced key as visible so showWhenHolds can
      // read its answers; we already confirmed it isVisible above.
      visible.add(element.showWhen.key)
      if (!showWhenHolds(element.showWhen, answers, visible)) {
        visiting.delete(elementKey)
        return false
      }
    }

    visible.add(elementKey)
    visiting.delete(elementKey)
    return true
  }

  for (const element of elements) {
    isVisible(element.elementKey)
  }

  return visible
}

/**
 * Validates answers against visible required fields and required groups.
 */
export function validateAnswers(
  elements: FormElement[],
  answers: FormAnswers
): FormValidationError[] {
  const visible = visibleElementKeys(elements, answers)
  const errors: FormValidationError[] = []

  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    if (!element.isRequired) continue
    if (!hasAnswer(element, answers)) {
      errors.push({
        elementKey: element.elementKey,
        message:
          element.listConfig?.requiredMessage?.trim() ||
          answerThis(),
      })
    }
  }

  // Required groups: if at least one member is visible, at least one visible
  // member must have an answer. Error against the first visible member.
  const groupKeys = new Set(
    elements
      .map((el) => el.requiredGroupKey)
      .filter((k): k is string => Boolean(k))
  )

  for (const groupKey of groupKeys) {
    const members = elements.filter((el) => el.requiredGroupKey === groupKey)
    const visibleMembers = members.filter((el) => visible.has(el.elementKey))
    if (visibleMembers.length === 0) continue

    const anyAnswered = visibleMembers.some((el) => hasAnswer(el, answers))
    if (!anyAnswered) {
      const first = visibleMembers.sort(
        (a, b) => a.displayOrder - b.displayOrder
      )[0]
      errors.push({
        elementKey: first.elementKey,
        message: answerAtLeastOne(),
      })
    }
  }

  // Option validity for radio / yes_no / checkbox (in_person allowed when flagged)
  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    if (
      element.elementType !== "radio" &&
      element.elementType !== "yes_no" &&
      element.elementType !== "checkbox"
    ) {
      continue
    }
    const allowed = new Set(optionsForElement(element).map((o) => o.value))
    const values = nonBlank(answers[element.elementKey])
    for (const value of values) {
      if (!allowed.has(value)) {
        errors.push({
          elementKey: element.elementKey,
          message: "Invalid option selected.",
        })
        break
      }
    }
  }

  // Intake on-file marker is accepted only on the four Medicare / NDIS keys.
  const onFileKeys = new Set([
    "in_medicare_number",
    "in_medicare_irn",
    "in_medicare_expiry",
    "in_ndis_number",
  ])
  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    const values = answers[element.elementKey] ?? []
    if (!values.some((value) => value.trim() === "on_file")) continue
    if (onFileKeys.has(element.elementKey)) continue
    errors.push({
      elementKey: element.elementKey,
      message: "Invalid option selected.",
    })
  }

  // Month and year answers are YYYY-MM. Older Intake answers may still be MM/YYYY.
  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    if (element.elementType !== "month_year") continue
    const values = nonBlank(answers[element.elementKey])
    if (values.length === 0) continue
    const value = values[0]!
    if (value === "on_file") continue
    if (!monthYearStored(value)) {
      errors.push({
        elementKey: element.elementKey,
        message: "Enter the month and year.",
      })
    }
  }

  // List maxItems: the server refuses more than the limit. Empty cards do not count.
  // An older saved answer already over the limit is shown as stored; this check
  // runs on submit, so a new submit cannot add more.
  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    if (
      element.elementType !== "person_list" &&
      element.elementType !== "history_list"
    ) {
      continue
    }
    const max = listMaxItems(element.listConfig)
    if (max == null) continue
    const values = answers[element.elementKey]
    const count =
      element.elementType === "person_list"
        ? cleanPersonListValues(values, element.listConfig).length
        : cleanHistoryListValues(values).length
    if (count > max) {
      errors.push({
        elementKey: element.elementKey,
        message: "Invalid option selected.",
      })
    }
  }

  // Whole-number validation for short_text fields flagged listConfig.wholeNumber
  for (const element of elements) {
    if (!visible.has(element.elementKey)) continue
    if (element.elementType !== "short_text") continue
    if (element.listConfig?.wholeNumber !== true) continue
    const values = nonBlank(answers[element.elementKey])
    if (values.length === 0) continue
    const value = values[0]!
    if (!/^\d+$/.test(value)) {
      errors.push({
        elementKey: element.elementKey,
        message: "Please enter a whole number.",
      })
    }
  }

  return errors
}

/**
 * FM-11 warnings for visible non-required choice questions (yes_no / radio)
 * left unanswered on practitioner forms (e.g. Stressors). Never blocks Save.
 */
export function unansweredOptionalChoiceWarnings(
  elements: FormElement[],
  answers: FormAnswers
): string[] {
  const visible = visibleElementKeys(elements, answers)
  return elements
    .filter(
      (el) =>
        visible.has(el.elementKey) &&
        !el.isRequired &&
        !el.requiredGroupKey &&
        (el.elementType === "yes_no" || el.elementType === "radio") &&
        !hasAnswer(el, answers)
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((el) => `${questionDisplayLabel(el)}: not answered`)
}

/**
 * Drops answers for hidden elements and blank text-list entries; trims text.
 */
export function cleanAnswers(
  elements: FormElement[],
  answers: FormAnswers
): FormAnswers {
  const visible = visibleElementKeys(elements, answers)
  const byKey = elementByKey(elements)
  const cleaned: FormAnswers = {}

  for (const [key, values] of Object.entries(answers)) {
    if (!visible.has(key)) continue
    const element = byKey.get(key)
    if (!element) continue

    if (element.elementType === "text_list") {
      const trimmed = nonBlank(values)
      if (trimmed.length > 0) cleaned[key] = trimmed
      continue
    }

    if (element.elementType === "person_list") {
      const cleanedList = cleanPersonListValues(values, element.listConfig)
      if (cleanedList.length > 0) cleaned[key] = cleanedList
      continue
    }

    if (element.elementType === "history_list") {
      const cleanedList = cleanHistoryListValues(values)
      if (cleanedList.length > 0) cleaned[key] = cleanedList
      continue
    }

    if (
      element.elementType === "short_text" ||
      element.elementType === "long_text" ||
      element.elementType === "date" ||
      element.elementType === "month_year"
    ) {
      const trimmed = nonBlank(values)
      if (trimmed.length > 0) {
        const value = trimmed[0]!
        cleaned[key] = [
          element.elementType === "month_year" && value !== "on_file"
            ? monthYearStored(value) || value
            : value,
        ]
      }
      continue
    }

    if (element.elementType === "tick") {
      if (nonBlank(values).includes(TICK_VALUE)) cleaned[key] = [TICK_VALUE]
      continue
    }

    if (
      element.elementType === "radio" ||
      element.elementType === "yes_no"
    ) {
      const trimmed = nonBlank(values)
      if (trimmed.length > 0) cleaned[key] = [trimmed[0]]
      continue
    }

    if (element.elementType === "checkbox") {
      let trimmed = nonBlank(values)
      const exclusive = element.listConfig?.exclusiveValues ?? []
      const inPersonExclusive = element.allowInPerson === true
      if (exclusive.length > 0 || inPersonExclusive) {
        // Keep the last exclusive if several somehow present; drop exclusives
        // when any non-exclusive is also selected.
        const exclusiveSet = new Set(exclusive)
        if (inPersonExclusive) exclusiveSet.add(IN_PERSON_VALUE)
        const hasExclusive = trimmed.some((v) => exclusiveSet.has(v))
        const hasOther = trimmed.some((v) => !exclusiveSet.has(v))
        if (hasExclusive && hasOther) {
          trimmed = trimmed.filter((v) => !exclusiveSet.has(v))
        } else if (hasExclusive) {
          const lastExclusive = [...trimmed].reverse().find((v) => exclusiveSet.has(v))
          trimmed = lastExclusive ? [lastExclusive] : []
        }
      }
      if (trimmed.length > 0) cleaned[key] = trimmed
      continue
    }

    // note and unknown types store nothing
  }

  return cleaned
}

/**
 * Turns clean answers into storage rows (one row per answer).
 * Radio uses the option's scoreValue; other types score 0.
 * text_list and checkbox options get response_order 1, 2, 3, …
 */
export function toResponseRows(
  elements: FormElement[],
  answers: FormAnswers
): FormResponseRow[] {
  const cleaned = cleanAnswers(elements, answers)
  const byKey = elementByKey(elements)
  const rows: FormResponseRow[] = []

  const orderedKeys = elements
    .filter((el) => cleaned[el.elementKey] !== undefined)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((el) => el.elementKey)

  for (const key of orderedKeys) {
    const element = byKey.get(key)
    if (!element) continue
    const values = cleaned[key] ?? []

    if (
      element.elementType === "text_list" ||
      element.elementType === "person_list" ||
      element.elementType === "history_list" ||
      element.elementType === "checkbox"
    ) {
      values.forEach((value, index) => {
        rows.push({
          elementKey: key,
          responseValue: value,
          responseOrder: index + 1,
          scoreValue: 0,
        })
      })
      continue
    }

    if (element.elementType === "radio" || element.elementType === "yes_no") {
      const value = values[0]
      if (!value) continue
      // in_person scores 0 and never matches option-based scoring/triggers on yes/no.
      const option = optionsForElement(element).find((o) => o.value === value)
      rows.push({
        elementKey: key,
        responseValue: value,
        responseOrder: null,
        scoreValue: value === IN_PERSON_VALUE ? 0 : (option?.scoreValue ?? 0),
      })
      continue
    }

    // tick, short_text, long_text, date
    const value = values[0]
    if (!value) continue
    rows.push({
      elementKey: key,
      responseValue: value,
      responseOrder: null,
      scoreValue: 0,
    })
  }

  return rows
}

/**
 * Pre-select every element that has an is_default_selection option, and seed
 * person_list presetEntries. Used when opening a new instance (edit mode loads
 * saved answers instead).
 */
export function defaultAnswersFromElements(
  elements: FormElement[]
): FormAnswers {
  const answers: FormAnswers = {}
  for (const element of elements) {
    const defaultOption = element.options.find((o) => o.isDefaultSelection)
    if (defaultOption) {
      answers[element.elementKey] = [defaultOption.value]
    }
    if (element.elementType === "person_list") {
      const presets = presetPersonListAnswers(element.listConfig)
      if (presets.length > 0) {
        answers[element.elementKey] = presets
      }
    }
  }
  return answers
}

/**
 * An element is pre-filled when its current answer equals its default-selection
 * option and the practitioner has not confirmed it yet.
 */
export function isElementPrefilled(
  element: FormElement,
  answers: FormAnswers,
  confirmedKeys: ReadonlySet<string>
): boolean {
  if (confirmedKeys.has(element.elementKey)) return false
  const defaultOption = element.options.find((o) => o.isDefaultSelection)
  if (!defaultOption) return false
  const values = nonBlank(answers[element.elementKey])
  if (values.length === 0) return false
  return values[0] === defaultOption.value
}

export function prefilledElementKeys(
  elements: FormElement[],
  answers: FormAnswers,
  confirmedKeys: ReadonlySet<string>
): string[] {
  const visible = visibleElementKeys(elements, answers)
  return elements
    .filter(
      (el) =>
        visible.has(el.elementKey) &&
        isElementPrefilled(el, answers, confirmedKeys)
    )
    .map((el) => el.elementKey)
}

/**
 * Dialog copy when saving with unconfirmed pre-filled answers.
 * sectionBadges are progress-bar letters/numbers (e.g. "2", "3", "5").
 */
export function prefilledConfirmDialogCopy(params: {
  count: number
  sectionBadges: string[]
}): { title: string; body: string } {
  const title = "Confirm pre-filled answers?"
  const uniqueBadges = [...new Set(params.sectionBadges)]
  const sectionList =
    uniqueBadges.length === 0
      ? ""
      : uniqueBadges.length === 1
        ? `section ${uniqueBadges[0]}`
        : uniqueBadges.length === 2
          ? `sections ${uniqueBadges[0]} and ${uniqueBadges[1]}`
          : `sections ${uniqueBadges.slice(0, -1).join(", ")} and ${uniqueBadges[uniqueBadges.length - 1]}`

  if (params.count === 1) {
    return {
      title,
      body: `1 pre-filled answer hasn't been confirmed (${sectionList}). Confirm it and save?`,
    }
  }

  return {
    title,
    body: `${params.count} pre-filled answers haven't been confirmed (${sectionList}). Confirm them and save?`,
  }
}

/**
 * Sections are distinct non-null group_label values, in first-seen display order.
 * When every element has a null group_label, returns one ungrouped section
 * (see presentSectionLabels / UNGROUPED_SECTION_KEY).
 * Precedence: skipped → N left (required unanswered) → N to confirm (pre-filled)
 * → done.
 */
export function sectionStatuses(
  elements: FormElement[],
  answers: FormAnswers,
  confirmedKeys: ReadonlySet<string> = new Set()
): SectionStatus[] {
  const visible = visibleElementKeys(elements, answers)
  const orderedLabels: string[] = []
  const byLabel = new Map<string, FormElement[]>()

  for (const element of elements) {
    const label = element.groupLabel
    if (!label) continue
    if (!byLabel.has(label)) {
      byLabel.set(label, [])
      orderedLabels.push(label)
    }
    byLabel.get(label)!.push(element)
  }

  const presentation = presentSectionLabels(orderedLabels)

  return presentation.sections.map((presented) => {
    const groupLabel = presented.groupLabel
    const sectionElements =
      groupLabel === UNGROUPED_SECTION_KEY
        ? elements
        : (byLabel.get(groupLabel) ?? [])
    const visibleInSection = sectionElements.filter((el) =>
      visible.has(el.elementKey)
    )
    const hasDefaults = sectionElements.some((el) =>
      el.options.some((o) => o.isDefaultSelection)
    )

    if (visibleInSection.length === 0) {
      return {
        groupLabel,
        letter: presented.badge,
        title: presented.title,
        status: "skipped" as const,
        left: 0,
        toConfirm: 0,
        hasDefaults,
      }
    }

    let left = 0
    const countedGroups = new Set<string>()
    let hasRequiredItems = false

    for (const element of visibleInSection) {
      if (element.elementType === "note") continue
      if (element.requiredGroupKey) {
        hasRequiredItems = true
        if (countedGroups.has(element.requiredGroupKey)) continue
        countedGroups.add(element.requiredGroupKey)
        const groupMembers = visibleInSection.filter(
          (el) => el.requiredGroupKey === element.requiredGroupKey
        )
        if (!groupMembers.some((el) => hasAnswer(el, answers))) {
          left += 1
        }
        continue
      }

      if (element.isRequired) {
        hasRequiredItems = true
        if (!hasAnswer(element, answers)) {
          left += 1
        }
      }
    }

    if (!hasRequiredItems) {
      for (const element of visibleInSection) {
        if (
          (element.elementType === "yes_no" || element.elementType === "radio") &&
          !hasAnswer(element, answers)
        ) {
          left += 1
        }
      }
    }

    const toConfirmItems = visibleInSection.filter(
      (element) =>
        element.elementType !== "note" &&
        isElementPrefilled(element, answers, confirmedKeys)
    )
    if (left === 0 && toConfirmItems.length === 0) {
      return {
        groupLabel,
        letter: presented.badge,
        title: presented.title,
        status: "done" as const,
        left: 0,
        toConfirm: 0,
        hasDefaults,
      }
    }
    // statusItems only lists gaps + to_confirm; include a done stub when anything
    // in the section is already answered so aggregate can tell not_started from left.
    const anyAnswered = visibleInSection.some(
      (el) => el.elementType !== "note" && hasAnswer(el, answers)
    )
    const statusItems = [
      ...Array.from({ length: left }, () => ({ hasValue: false, confirmed: false })),
      ...toConfirmItems.map(() => ({ hasValue: true, confirmed: false })),
      ...(anyAnswered && left > 0 ? [{ hasValue: true, confirmed: true }] : []),
    ]
    const agg = aggregateSectionStatus(statusItems, { hasDefaults })
    return {
      groupLabel,
      letter: presented.badge,
      title: presented.title,
      status: agg.status,
      left: agg.left,
      toConfirm: agg.toConfirm,
      hasDefaults,
    }
  })
}

/** Whether the form should show the sticky section progress bar (2+ sections, FM-15). */
export function showSectionProgressBar(elements: FormElement[]): boolean {
  const distinct = new Set<string>()
  for (const el of elements) {
    if (el.groupLabel) distinct.add(el.groupLabel)
    if (distinct.size >= 2) return true
  }
  return false
}

/**
 * Turns saved response rows back into FormAnswers, ordered by response_order.
 */
export function answersFromResponseRows(
  rows: Array<{
    elementKey: string
    responseValue: string
    responseOrder: number | null
  }>
): FormAnswers {
  const sorted = [...rows].sort((a, b) => {
    if (a.elementKey !== b.elementKey) {
      return a.elementKey.localeCompare(b.elementKey)
    }
    const ao = a.responseOrder ?? 0
    const bo = b.responseOrder ?? 0
    return ao - bo
  })

  const answers: FormAnswers = {}
  for (const row of sorted) {
    const list = answers[row.elementKey] ?? []
    list.push(row.responseValue)
    answers[row.elementKey] = list
  }
  return answers
}

/**
 * Short label from an element key when it has a clear section number
 * (e.g. lramp_a1 → "A1", lramp_e11_1 → "E11.1"). Otherwise null.
 */
export function elementShortLabel(elementKey: string): string | null {
  const stripped = elementKey.replace(/^[a-z]+_/i, "")
  const match = /^([a-z])(\d+)(?:_(\d+))?$/i.exec(stripped)
  if (!match) return null
  const letter = match[1].toUpperCase()
  const major = String(Number(match[2]))
  if (match[3]) {
    return `${letter}${major}.${Number(match[3])}`
  }
  return `${letter}${major}`
}

export function questionDisplayLabel(element: FormElement): string {
  const short = elementShortLabel(element.elementKey)
  if (short) return `${short}. ${element.questionText}`
  return element.questionText
}
