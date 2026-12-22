"use client"

import type { ReactNode } from "react"

import { ElementControl } from "@/components/assessments/form/element-control"
import type { ListEntryPresentation } from "@/components/assessments/form/list-entry-input"
import { PrefilledTag } from "@/components/shared/prefilled-tag"
import { Label } from "@/components/ui/label"
import {
  CONDITION_PREFILL_HINT,
  questionDisplayLabel,
  subgroupCardHasVisibleQuestion,
  visibleElementKeys,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { subgroupCardNeedsPanel } from "@/lib/assessments/subgroup-card-panel"
import type { QuestionNumber } from "@/lib/assessments/question-numbers"
import { REQUIRED_QUESTION_ERROR } from "@/lib/assessments/submit-error-copy"
import { cn } from "@/lib/utils"

function firstVisibleGroupMember(
  elements: FormElement[],
  groupKey: string,
  visible: Set<string>
): string | null {
  const members = elements
    .filter(
      (el) => el.requiredGroupKey === groupKey && visible.has(el.elementKey)
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)
  return members[0]?.elementKey ?? null
}

export function AssessmentFormCore({
  elements,
  answers,
  onAnswersChange,
  onElementActivate,
  prefilledKeys,
  conditionHintKeys,
  errors = [],
  disabled,
  /** When set, only render elements in this group (visibility still uses all elements). */
  groupLabel,
  /** person_list / history_list presentation; default inline. Client uses cards (CP-7). */
  listPresentation = "inline",
  /**
   * Client forms (CP-9): each run of the same subgroup_label is a card titled
   * by that label (untitled when null). Practitioner forms keep subgroup headings.
   */
  subgroupAsCards = false,
  /** Force-disable follow-up indenting. Default is indented (AT-9 / FM-2). */
  disableIndent,
  /**
   * AT-11 numbers for Practitioner assessments. When set, each question shows
   * the short number in grey and the text in bold (never as its own card).
   */
  questionNumbers,
  onDateBlur,
  medicareOnFile,
  ndisOnFile,
  onChangeMedicare,
  onChangeNdis,
  clientDateOfBirth = null,
}: {
  elements: FormElement[]
  answers: FormAnswers
  onAnswersChange: (next: FormAnswers) => void
  /** Called when the practitioner taps a control (confirms a pre-filled answer). */
  onElementActivate?: (elementKey: string) => void
  /** Element keys currently showing as pre-filled. */
  prefilledKeys?: ReadonlySet<string>
  /** CP-11: element keys still showing the helpful pre-fill hint. */
  conditionHintKeys?: ReadonlySet<string>
  errors?: FormValidationError[]
  disabled?: boolean
  groupLabel?: string | null
  listPresentation?: ListEntryPresentation
  subgroupAsCards?: boolean
  disableIndent?: boolean
  questionNumbers?: ReadonlyMap<string, QuestionNumber>
  onDateBlur?: (elementKey: string, value: string) => void
  medicareOnFile?: string | null
  ndisOnFile?: string | null
  onChangeMedicare?: () => void
  onChangeNdis?: () => void
  clientDateOfBirth?: string | null
}) {
  const noIndent = disableIndent === true
  const visible = visibleElementKeys(elements, answers)
  const errorByKey = new Map(errors.map((e) => [e.elementKey, e.message]))
  const inScope = groupLabel
    ? elements.filter((el) => el.groupLabel === groupLabel)
    : elements

  const groupFirstMember = new Map<string, string>()
  for (const element of elements) {
    if (!element.requiredGroupKey) continue
    if (groupFirstMember.has(element.requiredGroupKey)) continue
    const first = firstVisibleGroupMember(
      elements,
      element.requiredGroupKey,
      visible
    )
    if (first) groupFirstMember.set(element.requiredGroupKey, first)
  }

  function setAnswer(elementKey: string, values: string[]) {
    onElementActivate?.(elementKey)
    onAnswersChange({ ...answers, [elementKey]: values })
  }

  // Render in display order; nest children under parents visually.
  // Top-level within scope: no parent, or parent outside this group.
  const topLevel = inScope.filter((el) => {
    if (!visible.has(el.elementKey)) return false
    if (!el.parentElementKey) return true
    const parent = elements.find((p) => p.elementKey === el.parentElementKey)
    if (!parent) return true
    if (groupLabel && parent.groupLabel !== groupLabel) return true
    return false
  })

  function renderElement(element: FormElement, depth: number): ReactNode {
    if (!visible.has(element.elementKey)) return null

    const children = inScope.filter(
      (el) =>
        el.parentElementKey === element.elementKey &&
        visible.has(el.elementKey)
    )

    const isGroupFirst =
      element.requiredGroupKey &&
      groupFirstMember.get(element.requiredGroupKey) === element.elementKey

    const showRequiredMark = element.isRequired || Boolean(isGroupFirst)
    const rawError = errorByKey.get(element.elementKey)
    const errorMessage =
      rawError === "This question is required."
        ? REQUIRED_QUESTION_ERROR
        : rawError
    const isTick = element.elementType === "tick"
    const isNote = element.elementType === "note"
    if (
      medicareOnFile &&
      (element.elementKey === "in_medicare_irn" ||
        element.elementKey === "in_medicare_expiry")
    ) {
      return null
    }
    const onFileRow =
      medicareOnFile && element.elementKey === "in_medicare_number"
        ? { label: medicareOnFile, onChange: () => onChangeMedicare?.() }
        : ndisOnFile && element.elementKey === "in_ndis_number"
          ? { label: ndisOnFile, onChange: () => onChangeNdis?.() }
          : null
    const number = questionNumbers?.get(element.elementKey)
    const useAt11 = Boolean(questionNumbers)
    const groupLabelText = number
      ? `${number.short}. ${element.questionText}${
          showRequiredMark ? ", required" : ""
        }`
      : undefined

    return (
      <div
        key={element.elementKey}
        id={`question-${element.elementKey}`}
        role={useAt11 && !isNote ? "group" : undefined}
        aria-label={useAt11 && !isNote ? groupLabelText : undefined}
        className={cn(
          "space-y-2",
          // Practitioner forms indent follow-ups (FM-2). Client forms never indent (CP-9).
          depth > 0 && !noIndent && "ml-4 border-l-2 border-muted pl-4"
        )}
      >
        <div
          className={cn(
            "space-y-2 rounded-md p-1",
            errorMessage && "outline outline-2 outline-destructive/70"
          )}
        >
          {isNote ? (
            <p className="text-sm text-muted-foreground">{element.questionText}</p>
          ) : isTick ? (
            isGroupFirst ? (
              <div>
                <p className="text-xs text-muted-foreground">
                  Answer at least one of these.
                </p>
              </div>
            ) : null
          ) : (
            <div>
              <Label
                id={`el-${element.elementKey}-label`}
                htmlFor={
                  element.elementType === "long_text" ||
                  element.elementType === "short_text" ||
                  element.elementType === "date"
                    ? `el-${element.elementKey}`
                    : element.elementType === "month_year"
                      ? `el-${element.elementKey}-month`
                    : undefined
                }
                className={cn(
                  useAt11 ? "text-base leading-snug font-bold" : "text-sm font-medium"
                )}
              >
                {useAt11 && number ? (
                  <>
                    <span className="font-normal text-muted-foreground">
                      {number.short}.{" "}
                    </span>
                    {element.questionText}
                  </>
                ) : (
                  questionDisplayLabel(element)
                )}
                {showRequiredMark ? (
                  <span className="ml-1 text-destructive" aria-hidden>
                    *
                  </span>
                ) : null}
                {prefilledKeys?.has(element.elementKey) ? <PrefilledTag /> : null}
              </Label>
              {isGroupFirst ? (
                <p className="text-xs text-muted-foreground">
                  Answer at least one of these.
                </p>
              ) : null}
              {element.helpText ? (
                <p className="text-xs text-muted-foreground">{element.helpText}</p>
              ) : null}
            </div>
          )}

          {isNote ? null : (
            <ElementControl
              element={element}
              values={answers[element.elementKey] ?? []}
              onChange={(next) => setAnswer(element.elementKey, next)}
              onActivate={() => onElementActivate?.(element.elementKey)}
              error={Boolean(errorMessage)}
              disabled={disabled}
              listPresentation={listPresentation}
              showRequiredMark={isTick ? showRequiredMark : false}
              showConditionHint={
                element.elementType === "person_list" &&
                Boolean(conditionHintKeys?.has(element.elementKey))
              }
              onDateBlur={
                element.elementKey === "in_date_of_birth"
                  ? (value) => onDateBlur?.(element.elementKey, value)
                  : undefined
              }
              onFileRow={onFileRow}
              clientFacing={listPresentation === "cards" || subgroupAsCards}
              clientDateOfBirth={clientDateOfBirth}
            />
          )}

          {conditionHintKeys?.has(element.elementKey) &&
          element.elementType !== "person_list" &&
          element.elementType !== "note" ? (
            <p className="text-xs text-muted-foreground">
              {CONDITION_PREFILL_HINT}
            </p>
          ) : null}

          {errorMessage ? (
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </div>

        {children.map((child) => renderElement(child, depth + 1))}
      </div>
    )
  }

  if (subgroupAsCards) {
    // Bucket consecutive top-level elements by subgroupLabel into cards (CP-9).
    type Bucket = { label: string | null; elements: FormElement[] }
    const buckets: Bucket[] = []
    for (const element of topLevel) {
      const label = element.subgroupLabel
      const last = buckets[buckets.length - 1]
      if (last && last.label === label) {
        last.elements.push(element)
      } else {
        buckets.push({ label, elements: [element] })
      }
    }

    return (
      <div className="space-y-4">
        {buckets
          .filter((bucket) => subgroupCardHasVisibleQuestion(bucket.elements, visible))
          .map((bucket, index) => {
          const needsPanel = subgroupCardNeedsPanel(
            bucket.label,
            bucket.elements
          )
          return (
          <div
            key={`panel-${bucket.label ?? "none"}-${bucket.elements[0]?.elementKey ?? index}`}
            className={
              needsPanel
                ? "space-y-5 rounded-lg border bg-card p-4"
                : "space-y-5"
            }
          >
            {bucket.label ? (
              <h3 className="text-sm font-semibold">{bucket.label}</h3>
            ) : null}
            {bucket.elements.map((element) => renderElement(element, 0))}
          </div>
          )
        })}
      </div>
    )
  }

  // Practitioner (and default): flat subgroup headings.
  const nodes: ReactNode[] = []
  let lastSubgroup: string | null | undefined = undefined

  for (const element of topLevel) {
    if (element.subgroupLabel && element.subgroupLabel !== lastSubgroup) {
      nodes.push(
        <h3
          key={`subgroup-${element.elementKey}`}
          className="pt-2 text-sm font-semibold text-muted-foreground"
        >
          {element.subgroupLabel}
        </h3>
      )
      lastSubgroup = element.subgroupLabel
    } else if (!element.subgroupLabel) {
      lastSubgroup = element.subgroupLabel
    }
    nodes.push(renderElement(element, 0))
  }

  return <div className="space-y-5">{nodes}</div>
}
