/**
 * Pure answer-row builder for the shared results answer view — no UI.
 * Results pages only (AT-9, AT-11, AT-23).
 */

import {
  INTAKE_ON_FILE_KEYS,
  intakeOnFileDisplay,
} from "@/lib/assessments/intake-prefill"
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
import { formatMonth } from "@/lib/dates/format"
import { monthYearStored } from "@/lib/dates/month-year"
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"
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

export type AnswerRow =
  | { kind: "subheading"; label: string }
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
}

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
      return {
        kind: "text",
        value: (INTAKE_ON_FILE_KEYS as readonly string[]).includes(
          element.elementKey
        )
          ? intakeOnFileDisplay(values[0]!)
          : values[0]!,
      }
    case "date":
      return { kind: "text", value: formatDateAnswer(values[0]) }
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
        rows.push({
          kind: "answer",
          elementKey: element.elementKey,
          depth: depthOf(element, byKey),
          reference: number.full,
          question: element.questionText,
          answer: displayAnswer(element, answers),
        })
      }

      for (const element of retiredAnswered) {
        if (element.elementType === "note") continue
        pushSubheading(rows, element, lastSubgroup)
        const answer = displayAnswer(element, answers)
        if (answer.kind === "not_answered") continue
        rows.push({
          kind: "answer",
          elementKey: element.elementKey,
          depth: depthOf(element, byKey),
          reference: null,
          question: element.questionText,
          answer,
          noLongerAsked: true,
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
