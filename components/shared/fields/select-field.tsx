"use client"

import { type ReactNode } from "react"
import { Dropdown } from "@/components/shared/fields/dropdown"
import { Field } from "@/components/shared/fields/field"

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

/**
 * One shared dropdown (FD-7): native select, arrow visible, empty "Select…" first, 44 px.
 * Pass `includeEmpty={false}` when the field always has a value.
 */
export function SelectField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  options,
  emptyLabel = "Select…",
  includeEmpty = true,
  children,
  hint,
  error,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  client,
  action,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** When set, the empty first choice and these options are rendered. */
  options?: SelectOption[]
  emptyLabel?: string
  /** When false, no empty first option is added. */
  includeEmpty?: boolean
  /** Legacy option nodes. Prefer `options`. */
  children?: ReactNode
  hint?: string
  error?: string | null
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  action?: ReactNode
}) {
  const controlled = value !== undefined
  return (
    <Field
      id={id}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      client={client}
      action={action}
    >
      {(control) => (
        <Dropdown
          id={control.id}
          name={name}
          disabled={disabled}
          required={required}
          invalid={Boolean(error || control["aria-invalid"])}
          ariaLabel={hideLabel ? label : undefined}
          describedBy={control["aria-describedby"]}
          empty={controlled ? !value : undefined}
          value={controlled ? value : undefined}
          defaultValue={controlled ? undefined : defaultValue}
          onChange={onChange}
        >
          {options ? (
            <>
              {includeEmpty ? <option value="">{emptyLabel}</option> : null}
              {options.map((option) => (
                <option key={option.value || option.label} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
            </>
          ) : (
            children
          )}
        </Dropdown>
      )}
    </Field>
  )
}
