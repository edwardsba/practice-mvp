"use client"

import type { FocusEvent, ReactNode, SelectHTMLAttributes } from "react"
import { ChevronDown } from "lucide-react"

import { fieldDropdownArrowLook, fieldSelectLook } from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

/** The one dropdown (FD-7). Native select, appearance none, one arrow. */
export function Dropdown({
  id,
  name,
  value,
  defaultValue,
  disabled,
  required,
  invalid,
  empty,
  ariaLabel,
  describedBy,
  onChange,
  onBlur,
  children,
}: {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  disabled?: boolean
  required?: boolean
  invalid?: boolean
  empty?: boolean
  ariaLabel?: string
  describedBy?: string
  onChange?: (value: string) => void
  onBlur?: (event: FocusEvent<HTMLSelectElement>) => void
  children: ReactNode
} & Pick<SelectHTMLAttributes<HTMLSelectElement>, never>) {
  const controlled = value !== undefined
  return (
    <div className="relative min-w-0">
      <select
        id={id}
        name={name}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(fieldSelectLook({ error: invalid, empty }))}
        onBlur={onBlur}
        {...(controlled
          ? { value, onChange: (event) => onChange?.(event.target.value) }
          : {
              defaultValue,
              onChange: onChange ? (event) => onChange(event.target.value) : undefined,
            })}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className={cn(fieldDropdownArrowLook, disabled && "opacity-50")} />
    </div>
  )
}
