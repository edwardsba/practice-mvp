"use client"

import { useState, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { RadioOptionList, type RadioOption } from "@/components/shared/fields/radio-option-list"
import { SelectField } from "@/components/shared/fields/select-field"
import { singleChoiceDropdownShowsEmpty, singleChoiceUsesDropdown } from "@/lib/ui/field-choice"

/**
 * Single choice (FD-4, FD-5). A fixed set of answers is always rows.
 * A list that grows is a dropdown. Nothing switches by counting choices.
 */
export function SingleChoiceField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  options,
  hint,
  error,
  invalid,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  client,
  action,
  onActivate,
  grows,
  clearable,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  options: RadioOption[]
  hint?: string
  error?: string | null
  invalid?: boolean
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
  onActivate?: (value: string) => void
  /** The list grows from the practice's own data. */
  grows?: boolean
  /**
   * When the field is not required, tapping the selected row again clears it.
   * Defaults to true when the field is not required.
   */
  clearable?: boolean
}) {
  const controlled = value !== undefined
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? "")
  const current = controlled ? value : uncontrolled
  const canClear = clearable ?? !required
  const dropdown = singleChoiceUsesDropdown(grows)
  const hasEmptyChoice = options.some((option) => option.value === "")

  function setValue(next: string) {
    if (!controlled) setUncontrolled(next)
    onChange?.(next)
    onActivate?.(next)
  }

  if (dropdown) {
    return (
      <SelectField
        id={id}
        label={label}
        value={current}
        onChange={setValue}
        options={options}
        includeEmpty={singleChoiceDropdownShowsEmpty(current, required, hasEmptyChoice)}
        hint={hint}
        error={error}
        required={required}
        requiredMark={requiredMark}
        disabled={disabled}
        hideLabel={hideLabel}
        name={name}
        client={client}
        action={action}
      />
    )
  }

  return (
    <Field
      id={id}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      invalid={invalid}
      hideLabel={hideLabel}
      client={client}
      action={action}
    >
      {(control) => (
        <>
          {name && !controlled ? <input type="hidden" name={name} value={current} /> : null}
          <RadioOptionList
            id={id}
            options={options}
            value={current}
            onValueChange={setValue}
            onOptionActivate={onActivate}
            name={controlled ? name ?? id : undefined}
            labelledBy={`${id}-label`}
            aria-describedby={control["aria-describedby"]}
            aria-invalid={control["aria-invalid"]}
            required={required}
            disabled={disabled}
            invalid={Boolean(invalid || error)}
            clearable={canClear}
          />
        </>
      )}
    </Field>
  )
}
