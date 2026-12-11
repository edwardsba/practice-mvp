/**
 * Pure answer-row builder for the shared results answer view — no UI.
 * Results pages only (AT-9, AT-11, AT-23).
 */

import {
  formatHistoryListEntryLine,
  formatPersonListEntryLine,
  parseHistoryListEntry,
  parsePersonListEntry,
} from "@/lib/assessments/form-lists"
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
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"
import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import { hasLetterSectionPrefix } from "@/lib/assessments/section-presentation"
import {
  presentSectionLabels,
  UNGROUPED_SECTION_KEY,
} from "@/lib/assessments/section-presentation"

export type AnswerDisplay =
  | { kind: "text"; value: string }
  | { kind: "list"; values: string[] }
  | { kind: "not_answered" }

export type AnswerRow =
  | { kind: "subheading"; label: string }
  | {
      kind: "answer"
      elementKey: string
      depth: number
      /** Full reference for results (e.g. "C3.1" or "3"). */
      reference: string
      question: string
      answer: AnswerDisplay
    }

export type AnswerSection = {
  groupLabel: string
  /** Section letter A–Z when lettered; null for questionnaires (no letter). */
  letter: string | null
  title: string
  skipped: boolean
  rows: AnswerRow[]
}

function elementByKey(elements: FormElement[]): Map<string, FormElement> {
  return new Map(elements.map((el) => [el.elementKey, el]))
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

function formatDateAnswer(raw: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [year, month, day] = raw.split("-").map(Number)
    const date = new Date(Date.UTC(year, month - 1, day, 12))
    return date.toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: PRACTICE_TIMEZONE,
    })
  }
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: PRACTICE_TIMEZONE,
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
    case "person_list": {
      const lines = values
        .map((raw) => parsePersonListEntry(raw, element.listConfig))
        .filter((entry): entry is NonNullable<typeof entry> => entry != null)
        .map((entry) => {
          const { name, details } = formatPersonListEntryLine(
            entry,
            element.listConfig,
            "readonly"
          )
          return details ? `${name} · ${details}` : name
        })
      if (lines.length === 0) return { kind: "not_answered" }
      return { kind: "list", values: lines }
    }
    case "history_list": {
      const lines = values
        .map((raw) => parseHistoryListEntry(raw))
        .filter((entry): entry is NonNullable<typeof entry> => entry != null)
        .map((entry) => formatHistoryListEntryLine(entry))
      if (lines.length === 0) return { kind: "not_answered" }
      return { kind: "list", values: lines }
    }
    case "long_text":
    case "short_text":
      return { kind: "text", value: values[0] }
    case "date":
      return { kind: "text", value: formatDateAnswer(values[0]) }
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

/**
 * Build display sections for a completed assessment instance.
 * Sections follow group_label order; rows are visible elements in form order.
 * Blank optional (and any blank shown) questions read "Not answered".
 * Hidden sub-questions are omitted entirely.
 */
export function buildAnswerSections(
  elements: FormElement[],
  answers: FormAnswers
): AnswerSection[] {
  const visible = visibleElementKeys(elements, answers)
  const byKey = elementByKey(elements)
  const lettered = usesLetteredResultSections(elements)
  const numbers = assignQuestionNumbers(numberElementsFor(elements, lettered))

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
    ? practitionerSectionLabels(elements).map((section) => ({
        groupLabel: section.groupLabel,
        letter: section.letter as string | null,
        title: section.title,
      }))
    : presentSectionLabels([]).sections.map((presented) => ({
        groupLabel: presented.groupLabel,
        letter: null as string | null,
        title:
          presented.groupLabel === UNGROUPED_SECTION_KEY
            ? "Responses"
            : presented.title || "Responses",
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

    const visibleInSection = sectionElements.filter((el) =>
      visible.has(el.elementKey)
    )
    const skipped = visibleInSection.length === 0

    const rows: AnswerRow[] = []
    if (!skipped) {
      let lastSubgroup: string | null | undefined = undefined

      for (const element of visibleInSection) {
        if (element.elementType === "note") continue
        const number = numbers.get(element.elementKey)
        if (!number) continue

        const answer = displayAnswer(element, answers)

        const subgroup = element.subgroupLabel
        if (subgroup && subgroup !== lastSubgroup) {
          rows.push({ kind: "subheading", label: subgroup })
          lastSubgroup = subgroup
        } else if (!subgroup) {
          lastSubgroup = null
        }

        rows.push({
          kind: "answer",
          elementKey: element.elementKey,
          depth: depthOf(element, byKey),
          reference: number.full,
          question: element.questionText,
          answer,
        })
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
