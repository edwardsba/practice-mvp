"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { selectClassName } from "@/components/shared/fields/select-class"
import { cn } from "@/lib/utils"

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

/**
 * One shared dropdown (FD-7): native select, arrow visible, empty "Select…" first, 44 px.
 */
export function SelectField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  options,
  emptyLabel = "Select…",
  children,
  hint,
  error,
  required,
  showRequiredMark,
  disabled,
  hideLabel,
  name,
  client,
  className,
  selectClassName: selectClassNameProp,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** When set, the empty first choice and these options are rendered. */
  options?: SelectOption[]
  emptyLabel?: string
  /** Legacy option nodes. Prefer `options`. */
  children?: ReactNode
  hint?: string
  error?: string | null
  required?: boolean
  showRequiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  client?: ReactNode
  /** Wrapper classes (e.g. flex layout for label beside select). */
  className?: string
  selectClassName?: string
}) {
  const controlled = value !== undefined
  return (
    <Field
      id={id}
      label={label}
      required={required}
      showRequiredMark={showRequiredMark}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      client={client}
      className={className}
    >
      {(control) => (
        <select
          {...control}
          name={name}
          disabled={disabled}
          required={required}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : {
                defaultValue,
                onChange: onChange ? (event) => onChange(event.target.value) : undefined,
              })}
          className={cn(selectClassName, "w-full", error && "border-destructive", selectClassNameProp)}
        >
          {options ? (
            <>
              <option value="">{emptyLabel}</option>
              {options.map((option) => (
                <option key={option.value || "__empty"} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
            </>
          ) : (
            children
          )}
        </select>
      )}
    </Field>
  )
}
