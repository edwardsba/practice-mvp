"use client"

import { ElementControl } from "@/components/assessments/form/element-control"
import { FieldError } from "@/components/shared/messages"
import { PrefilledTag } from "@/components/shared/prefilled-tag"
import type { FormElement } from "@/lib/assessments/form-rules"
import { REQUIRED_QUESTION_ERROR } from "@/lib/assessments/submit-error-copy"
import { requiredStarLook } from "@/lib/ui/message-look"
import { cn } from "@/lib/utils"

/**
 * One question card (AT-7): number, bold text, required *, answers (FM-1).
 * Notes are not panels — use QuestionnaireNote instead.
 */
export function QuestionPanel({
  element,
  numberShort,
  values,
  onChange,
  onActivate,
  error = false,
  errorMessage,
  disabled = false,
  prefilled = false,
}: {
  element: FormElement
  /** Short number for forms, e.g. "3" or "3.1" (AT-11). */
  numberShort: string
  values: string[]
  onChange: (next: string[]) => void
  onActivate?: () => void
  error?: boolean
  errorMessage?: string | null
  disabled?: boolean
  prefilled?: boolean
}) {
  const labelId = `el-${element.elementKey}-label`
  const errorId = `el-${element.elementKey}-error`
  const groupLabel = `${numberShort}. ${element.questionText}${
    element.isRequired ? ", required" : ""
  }`
  const showError = error || Boolean(errorMessage?.trim())
  const message = errorMessage?.trim() || (showError ? REQUIRED_QUESTION_ERROR : "")

  return (
    <div
      id={`question-${element.elementKey}`}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={showError ? errorId : undefined}
      aria-label={groupLabel}
      className={cn(
        "space-y-3 rounded-xl border bg-card p-4 shadow-sm",
        showError && "border-destructive outline outline-2 outline-destructive/70"
      )}
    >
      <p id={labelId} className="text-base leading-snug font-bold">
        <span className="font-normal text-muted-foreground">{numberShort}. </span>
        {element.questionText}
        {element.isRequired ? (
          <span className={requiredStarLook} aria-hidden>
            {" "}
            *
          </span>
        ) : null}
        {prefilled ? <PrefilledTag /> : null}
      </p>
      {element.helpText ? (
        <p className="text-sm text-muted-foreground">{element.helpText}</p>
      ) : null}
      <ElementControl
        element={element}
        values={values}
        onChange={onChange}
        onActivate={onActivate}
        error={showError}
        disabled={disabled}
      />
      {showError && message ? (
        <FieldError id={errorId}>{message}</FieldError>
      ) : null}
    </div>
  )
}

/** Unnumbered note between panels (AT-11 / Stressors intro). */
export function QuestionnaireNote({ text }: { text: string }) {
  const trimmed = text.trim()
  if (!trimmed) return null
  return <p className="text-sm text-muted-foreground">{trimmed}</p>
}
