"use client"

import { type ReactNode } from "react"
import { ChevronDown } from "lucide-react"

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
  className,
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
  className?: string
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
      className={className}
    >
      {(control) => (
        <div className="relative min-w-0">
          <select
            {...control}
            name={name}
            disabled={disabled}
            required={required}
            aria-label={hideLabel ? label : undefined}
            {...(controlled
              ? { value, onChange: (event) => onChange?.(event.target.value) }
              : {
                  defaultValue,
                  onChange: onChange ? (event) => onChange(event.target.value) : undefined,
                })}
            className={cn(selectClassName, error && "border-destructive")}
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
          </select>
          <ChevronDown
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground",
              disabled && "opacity-50"
            )}
          />
        </div>
      )}
    </Field>
  )
}
