"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { RadioOptionList, type RadioOption } from "@/components/shared/fields/radio-option-list"
import { SelectField } from "@/components/shared/fields/select-field"

const ROW_MAX = 6

/**
 * FD-4 / FD-5: rows for 2–6 choices; a dropdown for 7 or more, or when `grows` is set.
 * Pass `layout="rows"` to keep full-width rows (assessment forms).
 */
export function SingleChoiceField({
  id,
  label,
  value,
  onChange,
  options,
  grows = false,
  layout = "auto",
  hint,
  error,
  invalid,
  required,
  disabled,
  hideLabel,
  name,
  client,
  onActivate,
  emptyLabel = "Select…",
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: RadioOption[]
  /** A list that grows (appointment types, templates) always uses a dropdown. */
  grows?: boolean
  /** `auto` applies FD-5. `rows` keeps the assessment full-width look. */
  layout?: "auto" | "rows" | "dropdown"
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  onActivate?: (value: string) => void
  emptyLabel?: string
}) {
  const showInvalid = Boolean(invalid || error)
  const useDropdown =
    layout === "dropdown" ||
    (layout === "auto" && (grows || options.length > ROW_MAX))

  if (useDropdown) {
    return (
      <SelectField
        id={id}
        label={label}
        value={value}
        onChange={onChange}
        options={options}
        emptyLabel={emptyLabel}
        hint={hint}
        error={error}
        required={required}
        disabled={disabled}
        hideLabel={hideLabel}
        name={name}
        client={client}
        className={showInvalid ? "border-destructive" : undefined}
      />
    )
  }

  return (
    <Field
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={hideLabel}
      client={client}
    >
      {(control) => (
        <RadioOptionList
          options={options}
          value={value || undefined}
          onValueChange={onChange}
          onOptionActivate={onActivate}
          name={name ?? id}
          aria-labelledby={hideLabel ? `${id}-label` : undefined}
          aria-describedby={control["aria-describedby"]}
          aria-invalid={control["aria-invalid"]}
          required={required}
          disabled={disabled}
          invalid={showInvalid}
        />
      )}
    </Field>
  )
}
