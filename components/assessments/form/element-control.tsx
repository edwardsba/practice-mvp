"use client"

import {
  ListEntryInput,
  type ListEntryPresentation,
} from "@/components/assessments/form/list-entry-input"
import { RadioOptionList } from "@/components/assessments/form/radio-option-list"
import { TextListInput } from "@/components/assessments/form/text-list-input"
import { DateField, DateOfBirthField, MonthYearField } from "@/components/shared/date-fields"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  optionsForElement,
  toggleExclusiveCheckboxValues,
  TICK_VALUE,
  type FormElement,
} from "@/lib/assessments/form-rules"
import { cn } from "@/lib/utils"

export function ElementControl({
  element,
  values,
  onChange,
  onActivate,
  error,
  disabled,
  listPresentation = "inline",
  showConditionHint = false,
  onDateBlur,
  onFileRow,
  showRequiredMark = false,
  clientFacing = false,
  clientDateOfBirth = null,
}: {
  element: FormElement
  values: string[]
  onChange: (next: string[]) => void
  /** Fires when the practitioner interacts with a choice (incl. re-tap). */
  onActivate?: () => void
  error?: boolean
  disabled?: boolean
  /** person_list / history_list presentation; default inline. Client uses cards (CP-7). */
  listPresentation?: ListEntryPresentation
  /** CP-11 muted line on a seeded person_list card. */
  showConditionHint?: boolean
  onDateBlur?: (value: string) => void
  /** Medicare or NDIS number already on file: show the partial row instead of the input. */
  onFileRow?: { label: string; onChange: () => void } | null
  /** Tick only: red * at the end of the label (AT-12). */
  showRequiredMark?: boolean
  /** DT-5 client wording on date of birth. */
  clientFacing?: boolean
  /** Used by history When so an age can be picked beside Year. */
  clientDateOfBirth?: string | null
}) {
  const id = `el-${element.elementKey}`

  switch (element.elementType) {
    case "yes_no":
    case "radio":
      return (
        <RadioOptionList
          options={optionsForElement(element)}
          value={values[0]}
          onValueChange={(next) => onChange([next])}
          onOptionActivate={() => onActivate?.()}
          name={id}
          aria-labelledby={`${id}-label`}
          required={element.isRequired}
          disabled={disabled}
        />
      )

    case "checkbox": {
      const options = optionsForElement(element)
      const exclusiveValues = element.listConfig?.exclusiveValues ?? []
      const inPersonExclusive = element.allowInPerson === true
      return (
        <div className="flex flex-col gap-2" role="group" aria-labelledby={`${id}-label`}>
          {options.map((option) => {
            const optionId = `${id}-${option.value}`
            const checked = values.includes(option.value)
            return (
              <label
                key={option.value}
                htmlFor={optionId}
                className={cn(
                  "flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-3 py-2",
                  checked ? "border-primary bg-primary/5" : "border-input",
                  error && "border-destructive"
                )}
              >
                <input
                  id={optionId}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    onChange(
                      toggleExclusiveCheckboxValues(
                        values,
                        option.value,
                        exclusiveValues,
                        inPersonExclusive
                      )
                    )
                  }}
                  className="mt-1 size-4 shrink-0 rounded border border-muted-foreground"
                />
                <span className="text-sm leading-snug">{option.label}</span>
              </label>
            )
          })}
        </div>
      )
    }

    case "note":
      return null

    case "tick": {
      const checked = values.includes(TICK_VALUE)
      return (
        <label
          htmlFor={id}
          className={cn(
            "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2",
            checked ? "border-primary bg-primary/5" : "border-input",
            error && "border-destructive"
          )}
        >
          <input
            id={id}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onChange={() => onChange(checked ? [] : [TICK_VALUE])}
            className="size-4 shrink-0 rounded border border-muted-foreground"
          />
          <span className="text-sm font-medium">
            {element.questionText}
            {showRequiredMark ? (
              <span className="ml-1 text-destructive" aria-hidden>
                *
              </span>
            ) : null}
          </span>
        </label>
      )
    }

    case "text_list":
      return (
        <TextListInput
          id={id}
          values={values}
          onChange={onChange}
          disabled={disabled}
          error={error}
        />
      )

    case "person_list":
      return (
        <ListEntryInput
          id={id}
          mode="person"
          values={values}
          onChange={onChange}
          config={element.listConfig}
          disabled={disabled}
          error={error}
          presentation={listPresentation}
          showConditionHint={showConditionHint}
        />
      )

    case "history_list":
      return (
        <ListEntryInput
          id={id}
          mode="history"
          values={values}
          onChange={onChange}
          config={element.listConfig}
          disabled={disabled}
          error={error}
          presentation={listPresentation}
          clientDateOfBirth={clientDateOfBirth}
        />
      )

    case "long_text":
      return (
        <Textarea
          id={id}
          value={values[0] ?? ""}
          disabled={disabled}
          onChange={(event) => onChange([event.target.value])}
          className={cn(
            "min-h-28",
            error && "border-destructive focus-visible:ring-destructive/40"
          )}
        />
      )

    case "short_text":
      if (onFileRow) {
        return (
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2">
            <p className="text-sm">{onFileRow.label}</p>
            <button
              type="button"
              className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              onClick={onFileRow.onChange}
              disabled={disabled}
            >
              Change
            </button>
          </div>
        )
      }
      return (
        <Input
          id={id}
          value={values[0] ?? ""}
          disabled={disabled}
          inputMode={element.listConfig?.wholeNumber ? "numeric" : undefined}
          pattern={element.listConfig?.wholeNumber ? "[0-9]*" : undefined}
          onChange={(event) => onChange([event.target.value])}
          className={cn(
            "min-h-11",
            error && "border-destructive focus-visible:ring-destructive/40"
          )}
        />
      )

    case "month_year":
      return (
        <MonthYearField
          id={id}
          label={element.questionText}
          hideLabel
          value={values[0] ?? ""}
          disabled={disabled}
          invalid={error}
          onChange={(next) => onChange(next ? [next] : [])}
        />
      )

    case "date":
      if (element.elementKey === "in_date_of_birth" || element.elementKey.includes("date_of_birth")) {
        return (
          <DateOfBirthField
            id={id}
            label={element.questionText}
            hideLabel
            clientFacing={clientFacing}
            required={element.isRequired}
            value={values[0] ?? ""}
            disabled={disabled}
            invalid={error}
            onChange={(next) => onChange([next])}
            onBlur={(next) => onDateBlur?.(next)}
          />
        )
      }
      return (
        <DateField
          id={id}
          label={element.questionText}
          hideLabel
          value={values[0] ?? ""}
          disabled={disabled}
          invalid={error}
          onChange={(next) => onChange([next])}
          onBlur={(next) => onDateBlur?.(next)}
        />
      )

    default:
      return null
  }
}
