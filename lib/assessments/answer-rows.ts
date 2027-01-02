/**
 * Pure answer-row builder for the shared results answer view — no UI.
 * Results pages only (AT-9, AT-11, AT-23).
 */

import {
  INTAKE_ON_FILE_KEYS,
  intakeOnFileDisplay,
} from "@/lib/assessments/intake-prefill"
import {
  historyListFieldsShown,
  listChoiceLabel,
  listFieldLabel,
  listItemNoun,
  parseHistoryListEntry,
  parsePersonListEntry,
  personListFieldsShownForEntry,
  type FormListConfig,
  type HistoryListEntry,
  type HistoryListFieldKey,
  type PersonListEntry,
  type PersonListFieldKey,
} from "@/lib/assessments/form-lists"
import { formatFlexibleDate, formatMonth, formatDate } from "@/lib/dates/format"
import { isPartialDate } from "@/lib/dates/partial-date"
import {
  IN_PERSON_LABEL,
  IN_PERSON_VALUE,
  visibleElementKeys,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import {
  assignQuestionNumbers,
  type QuestionNumberElement,
} from "@/lib/assessments/question-numbers"
import { monthYearStored } from "@/lib/dates/month-year"
import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import { hasLetterSectionPrefix } from "@/lib/assessments/section-presentation"
import {
  presentSectionLabels,
  UNGROUPED_SECTION_KEY,
} from "@/lib/assessments/section-presentation"
import { stripSectionLetterPrefix } from "@/lib/assessments/section-title-display"

export type AnswerDisplay =
  | { kind: "text"; value: string }
  | { kind: "list"; values: string[] }
  | { kind: "not_answered" }
  /** Question line for a list that has entries: nothing on the right (DP-1). */
  | { kind: "none" }

export type AnswerRow =
  /** No indent: a heading over the rows that follow. With one: a list entry's own line. */
  | { kind: "subheading"; label: string; indent?: 0 | 1 | 2 }
  /** The rows that follow belong to no subheading. */
  | { kind: "group_end" }
  | {
      kind: "answer"
      elementKey: string
      depth: number
      /** Full reference for results (e.g. "C3.1" or "3"); null when retired. */
      reference: string | null
      question: string
      answer: AnswerDisplay
      /** Retired question that still has an answer on this result. */
      noLongerAsked?: boolean
    }

export type AnswerSection = {
  groupLabel: string
  /** Section letter A–Z when lettered; null for questionnaires (no letter). */
  letter: string | null
  title: string
  skipped: boolean
  rows: AnswerRow[]
  /** A long or background section that starts folded. */
  startClosed?: boolean
}

/** One line of a section built from stored scores, not from the form's questions. */
export function storedRow(
  question: string,
  answer: string | readonly string[] | null | undefined,
  options?: { depth?: number; /** The tool's own number, such as A1. */ reference?: string }
): AnswerRow {
  const display: AnswerDisplay = Array.isArray(answer)
    ? { kind: "list", values: [...answer] }
    : typeof answer === "string" && answer.trim()
      ? { kind: "text", value: answer }
      : { kind: "not_answered" }
  return {
    kind: "answer",
    elementKey: `stored:${question}`,
    depth: options?.depth ?? 0,
    reference: options?.reference ?? null,
    question,
    answer: display,
  }
}

/** A section built from stored scores (PID-5 facets, SAGE-SR reports). */
export function storedSection(
  title: string,
  rows: AnswerRow[],
  options?: { startClosed?: boolean }
): AnswerSection {
  return {
    groupLabel: title,
    letter: null,
    title,
    skipped: false,
    rows,
    startClosed: options?.startClosed,
  }
}

/** The title of a section that holds the answers and has no name of its own. */
export const ANSWERS_SECTION_TITLE = "Answers"

function elementByKey(elements: FormElement[]): Map<string, FormElement> {
  return new Map(elements.map((el) => [el.elementKey, el]))
}

function isActiveElement(element: FormElement): boolean {
  return element.isActive !== false
}

function depthOf(
  element: FormElement,
  byKey: Map<string, FormElement>
): number {
  let depth = 0
  let parentKey = element.parentElementKey
  while (parentKey) {
    depth += 1
    parentKey = byKey.get(parentKey)?.parentElementKey ?? null
  }
  return depth
}

function nonBlank(values: string[] | undefined): string[] {
  if (!values) return []
  return values.map((v) => v.trim()).filter((v) => v.length > 0)
}

function hasStoredAnswer(element: FormElement, answers: FormAnswers): boolean {
  if (element.elementType === "note") return false
  return nonBlank(answers[element.elementKey]).length > 0
}

function isListElement(element: FormElement): boolean {
  return (
    element.elementType === "person_list" ||
    element.elementType === "history_list"
  )
}

function listEntries(
  element: FormElement,
  values: string[]
): Array<PersonListEntry | HistoryListEntry> {
  if (element.elementType === "person_list") {
    return values
      .map((raw) => parsePersonListEntry(raw, element.listConfig))
      .filter((entry): entry is PersonListEntry => entry != null)
  }
  return values
    .map((raw) => parseHistoryListEntry(raw))
    .filter((entry): entry is HistoryListEntry => entry != null)
}

/** List field lines use the same indent as follow-up questions. */
function listFieldIndent(questionDepth: number): 1 | 2 {
  return questionDepth >= 1 ? 2 : 1
}

function textOrBlank(value: string | undefined): AnswerDisplay {
  if (value == null || value.trim().length === 0) return { kind: "not_answered" }
  return { kind: "text", value }
}

function numberOrBlank(value: number | undefined): AnswerDisplay {
  if (value == null) return { kind: "not_answered" }
  return { kind: "text", value: String(value) }
}

function historyWhenDisplay(when: string | undefined): AnswerDisplay {
  if (when == null || when.trim().length === 0) return { kind: "not_answered" }
  const raw = when.trim()
  if (isPartialDate(raw)) {
    return { kind: "text", value: formatFlexibleDate(raw) || raw }
  }
  return { kind: "text", value: raw }
}

function personFieldAnswer(
  field: PersonListFieldKey,
  entry: PersonListEntry,
  config: FormListConfig | null | undefined
): AnswerDisplay {
  switch (field) {
    case "firstName":
      return textOrBlank(entry.firstName)
    case "lastName":
      return textOrBlank(entry.lastName)
    case "age":
      return numberOrBlank(entry.age)
    case "relationship":
      return textOrBlank(listChoiceLabel(entry.relationship, config?.relationshipChoices))
    case "livesWith":
      if (entry.livesWith === "yes") return { kind: "text", value: "Yes" }
      if (entry.livesWith === "no") return { kind: "text", value: "No" }
      return { kind: "not_answered" }
    case "fromYear":
      return numberOrBlank(entry.fromYear)
    case "toYear":
      return numberOrBlank(entry.toYear)
    case "howEnded":
      return textOrBlank(listChoiceLabel(entry.howEnded, config?.howEndedChoices))
    case "passedAway":
      return entry.passedAway === true
        ? { kind: "text", value: "Yes" }
        : { kind: "not_answered" }
    case "deathYear":
      return numberOrBlank(entry.deathYear)
    case "phone":
      return textOrBlank(entry.phone)
    case "role":
      return textOrBlank(entry.role)
    case "organisation":
      return textOrBlank(entry.organisation)
    default:
      return { kind: "not_answered" }
  }
}

function historyFieldAnswer(
  field: HistoryListFieldKey,
  entry: HistoryListEntry
): AnswerDisplay {
  if (field === "what") return textOrBlank(entry.what)
  return historyWhenDisplay(entry.when)
}

function listEntryHeading(
  element: FormElement,
  index: number
): string {
  const presets = element.listConfig?.presetEntries
  const presetTitle = presets?.[index]?.title?.trim()
  if (presetTitle) return presetTitle
  const mode = element.elementType === "history_list" ? "history" : "person"
  return `${listItemNoun(mode, element.listConfig)} ${index + 1}`
}

function pushListEntryRows(
  rows: AnswerRow[],
  element: FormElement,
  answers: FormAnswers,
  questionDepth: number
) {
  const values = nonBlank(answers[element.elementKey])
  const entries = listEntries(element, values)
  const presets = element.listConfig?.presetEntries
  const hideRelationship = Boolean(presets && presets.length > 0)
  const showHeadings = entries.length > 1
  const fieldDepth = listFieldIndent(questionDepth)
  const headingIndent = listFieldIndent(questionDepth)

  entries.forEach((entry, index) => {
    if (showHeadings) {
      rows.push({
        kind: "subheading",
        label: listEntryHeading(element, index),
        indent: headingIndent,
      })
    }
    if (element.elementType === "person_list") {
      const person = entry as PersonListEntry
      const fields = personListFieldsShownForEntry(element.listConfig, person, {
        hideRelationship:
          hideRelationship && index < (presets?.length ?? 0),
      })
      for (const field of fields) {
        rows.push({
          kind: "answer",
          elementKey: `${element.elementKey}:${index}:${field}`,
          depth: fieldDepth,
          reference: null,
          question: listFieldLabel(element.listConfig, field),
          answer: personFieldAnswer(field, person, element.listConfig),
        })
      }
      return
    }
    const history = entry as HistoryListEntry
    for (const field of historyListFieldsShown()) {
      rows.push({
        kind: "answer",
        elementKey: `${element.elementKey}:${index}:${field}`,
        depth: fieldDepth,
        reference: null,
        question: listFieldLabel(element.listConfig, field),
        answer: historyFieldAnswer(field, history),
      })
    }
  })
}

function displayAnswer(
  element: FormElement,
  answers: FormAnswers
): AnswerDisplay {
  if (element.elementType === "note") {
    return { kind: "not_answered" }
  }
  const values = nonBlank(answers[element.elementKey])
  if (values.length === 0) {
    return { kind: "not_answered" }
  }

  switch (element.elementType) {
    case "radio":
    case "yes_no": {
      const value = values[0]
      if (value === IN_PERSON_VALUE) {
        return { kind: "text", value: IN_PERSON_LABEL }
      }
      const option = element.options.find((o) => o.value === value)
      return { kind: "text", value: option?.label ?? value }
    }
    case "checkbox": {
      const selected = new Set(values)
      const optionLabels = new Map(
        element.options.map((o) => [o.value, o.label] as const)
      )
      if (element.allowInPerson === true) {
        optionLabels.set(IN_PERSON_VALUE, IN_PERSON_LABEL)
      }
      const labels = [...selected]
        .map((value) => optionLabels.get(value) ?? value)
        .filter(Boolean)
      if (labels.length === 0) return { kind: "not_answered" }
      return { kind: "list", values: labels }
    }
    case "tick":
      return { kind: "text", value: "Yes" }
    case "text_list":
      return { kind: "list", values }
    case "person_list":
    case "history_list": {
      const entries = listEntries(element, values)
      if (entries.length === 0) return { kind: "not_answered" }
      return { kind: "none" }
    }
    case "long_text":
    case "short_text":
      return {
        kind: "text",
        value: (INTAKE_ON_FILE_KEYS as readonly string[]).includes(
          element.elementKey
        )
          ? intakeOnFileDisplay(values[0]!)
          : values[0]!,
      }
    case "date":
      return { kind: "text", value: formatDate(values[0]) || values[0] }
    case "month_year": {
      const raw = values[0]!
      if ((INTAKE_ON_FILE_KEYS as readonly string[]).includes(element.elementKey)) {
        const onFile = intakeOnFileDisplay(raw)
        if (onFile !== raw) return { kind: "text", value: onFile }
      }
      const stored = monthYearStored(raw)
      return { kind: "text", value: stored ? formatMonth(stored) : raw }
    }
    default:
      return { kind: "text", value: values[0] }
  }
}

/**
 * Questionnaires (AT-14): no lettered sections — even when a single unprefixed
 * group_label is stored for form layout (e.g. Stressors).
 * Practitioner / client forms with letter-prefixed or multiple sections are lettered.
 */
export function usesLetteredResultSections(elements: FormElement[]): boolean {
  const labels = [
    ...new Set(
      elements
        .map((el) => el.groupLabel?.trim() || "")
        .filter((label) => label.length > 0)
    ),
  ]
  if (labels.length === 0) return false
  if (labels.some((label) => hasLetterSectionPrefix(label))) return true
  return labels.length > 1
}

function numberElementsFor(
  elements: FormElement[],
  lettered: boolean
): QuestionNumberElement[] {
  return elements.map((el) => ({
    elementKey: el.elementKey,
    elementType: el.elementType,
    displayOrder: el.displayOrder,
    groupLabel: lettered ? el.groupLabel : null,
    subgroupLabel: el.subgroupLabel,
    parentElementKey: el.parentElementKey,
  }))
}

function pushSubheading(
  rows: AnswerRow[],
  element: FormElement,
  lastSubgroup: { value: string | null | undefined }
) {
  const subgroup = element.subgroupLabel
  if (subgroup && subgroup !== lastSubgroup.value) {
    rows.push({ kind: "subheading", label: subgroup })
    lastSubgroup.value = subgroup
  } else if (!subgroup) {
    // A question after a subgroup that belongs to none ends that group.
    if (lastSubgroup.value) rows.push({ kind: "group_end" })
    lastSubgroup.value = null
  }
}

/**
 * Build display sections for a completed assessment instance.
 * - Numbers/letters from **active** questions only (same as the form).
 * - Inactive questions are omitted unless this result holds an answer.
 * - Answered inactive questions are unnumbered and marked "(no longer asked)".
 * - "Not answered" only for active shown questions left blank.
 */
export function buildAnswerSections(
  elements: FormElement[],
  answers: FormAnswers
): AnswerSection[] {
  const byKey = elementByKey(elements)
  const activeElements = elements.filter(isActiveElement)
  const lettered = usesLetteredResultSections(activeElements)
  const numbers = assignQuestionNumbers(
    numberElementsFor(activeElements, lettered)
  )
  const visible = visibleElementKeys(activeElements, answers)

  const byLabel = new Map<string, FormElement[]>()
  if (lettered) {
    for (const element of elements) {
      const label = element.groupLabel
      if (!label) continue
      if (!byLabel.has(label)) {
        byLabel.set(label, [])
      }
      byLabel.get(label)!.push(element)
    }
  }

  const sectionSpecs = lettered
    ? (() => {
        const fromActive = practitionerSectionLabels(activeElements).map(
          (section) => ({
            groupLabel: section.groupLabel,
            letter: section.letter as string | null,
            title: section.title,
          })
        )
        const seen = new Set(fromActive.map((s) => s.groupLabel))
        // Sections that only exist as retired answered questions.
        for (const element of elements) {
          if (isActiveElement(element)) continue
          if (!hasStoredAnswer(element, answers)) continue
          const label = element.groupLabel?.trim() || ""
          if (!label || seen.has(label)) continue
          seen.add(label)
          fromActive.push({
            groupLabel: label,
            letter: null,
            title: stripSectionLetterPrefix(label) || label,
          })
        }
        return fromActive
      })()
    : presentSectionLabels([]).sections.map((presented) => ({
        groupLabel: presented.groupLabel,
        letter: null as string | null,
        title:
          presented.groupLabel === UNGROUPED_SECTION_KEY
            ? ANSWERS_SECTION_TITLE
            : presented.title || ANSWERS_SECTION_TITLE,
      }))

  return sectionSpecs.map((spec) => {
    const groupLabel = spec.groupLabel
    const sectionElements = (
      groupLabel === UNGROUPED_SECTION_KEY
        ? elements
        : (byLabel.get(groupLabel) ?? [])
    )
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)

    const activeInSection = sectionElements.filter(
      (el) => isActiveElement(el) && visible.has(el.elementKey)
    )
    const retiredAnswered = sectionElements.filter(
      (el) => !isActiveElement(el) && hasStoredAnswer(el, answers)
    )

    const skipped =
      activeInSection.filter((el) => el.elementType !== "note").length === 0 &&
      retiredAnswered.length === 0

    const rows: AnswerRow[] = []
    if (!skipped) {
      const lastSubgroup = { value: undefined as string | null | undefined }

      for (const element of activeInSection) {
        if (element.elementType === "note") continue
        const number = numbers.get(element.elementKey)
        if (!number) continue

        pushSubheading(rows, element, lastSubgroup)
        const depth = depthOf(element, byKey)
        const answer = displayAnswer(element, answers)
        rows.push({
          kind: "answer",
          elementKey: element.elementKey,
          depth,
          reference: number.full,
          question: element.questionText,
          answer,
        })
        if (isListElement(element) && answer.kind === "none") {
          pushListEntryRows(rows, element, answers, depth)
        }
      }

      for (const element of retiredAnswered) {
        if (element.elementType === "note") continue
        pushSubheading(rows, element, lastSubgroup)
        const answer = displayAnswer(element, answers)
        if (answer.kind === "not_answered") continue
        const depth = depthOf(element, byKey)
        rows.push({
          kind: "answer",
          elementKey: element.elementKey,
          depth,
          reference: null,
          question: element.questionText,
          answer,
          noLongerAsked: true,
        })
        if (isListElement(element) && answer.kind === "none") {
          pushListEntryRows(rows, element, answers, depth)
        }
      }
    }

    return {
      groupLabel,
      letter: spec.letter,
      title: spec.title,
      skipped,
      rows,
    }
  })
}
