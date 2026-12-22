"use client"

import {
  ListEntryInput,
  type ListEntryPresentation,
} from "@/components/assessments/form/list-entry-input"
import { TextListInput } from "@/components/assessments/form/text-list-input"
import { DateField, DateOfBirthField, MonthYearField } from "@/components/shared/date-fields"
import {
  LongTextField,
  MultiChoiceField,
  SingleChoiceField,
  TextField,
  TickField,
} from "@/components/shared/fields"
import {
  optionsForElement,
  toggleExclusiveCheckboxValues,
  TICK_VALUE,
  type FormElement,
} from "@/lib/assessments/form-rules"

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
        <SingleChoiceField
          id={id}
          label={element.questionText}
          hideLabel
          value={values[0] ?? ""}
          onChange={(next) => onChange([next])}
          onActivate={() => onActivate?.()}
          options={optionsForElement(element)}
          required={element.isRequired}
          disabled={disabled}
          invalid={error}
          clearable={false}
          name={id}
        />
      )

    case "checkbox": {
      const exclusiveValues = element.listConfig?.exclusiveValues ?? []
      const inPersonExclusive = element.allowInPerson === true
      return (
        <MultiChoiceField
          id={id}
          label={element.questionText}
          hideLabel
          values={values}
          options={optionsForElement(element)}
          required={element.isRequired}
          disabled={disabled}
          invalid={error}
          onChange={onChange}
          toggleValue={(current, optionValue) =>
            toggleExclusiveCheckboxValues(
              current,
              optionValue,
              exclusiveValues,
              inPersonExclusive
            )
          }
        />
      )
    }

    case "note":
      return null

    case "tick":
      return (
        <TickField
          id={id}
          label={element.questionText}
          hideLabel
          rowLabel={element.questionText}
          checked={values.includes(TICK_VALUE)}
          required={showRequiredMark || element.isRequired}
          requiredMark={showRequiredMark}
          disabled={disabled}
          invalid={error}
          onChange={(checked) => onChange(checked ? [TICK_VALUE] : [])}
        />
      )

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
        <LongTextField
          id={id}
          label={element.questionText}
          hideLabel
          value={values[0] ?? ""}
          disabled={disabled}
          invalid={error}
          onChange={(next) => onChange([next])}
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
        <TextField
          id={id}
          label={element.questionText}
          hideLabel
          value={values[0] ?? ""}
          disabled={disabled}
          invalid={error}
          inputMode={element.listConfig?.wholeNumber ? "numeric" : undefined}
          pattern={element.listConfig?.wholeNumber ? "[0-9]*" : undefined}
          onChange={(next) => onChange([next])}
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
