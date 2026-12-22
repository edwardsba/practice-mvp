"use client"

import { tickBoxClassName } from "@/components/shared/fields/select-class"
import { cn } from "@/lib/utils"

/** The one square tick box. Used in tick rows and in the report appointments table. */
export function TickBox({
  id,
  name,
  checked,
  defaultChecked,
  onChange,
  disabled,
  value,
  required,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
}: {
  id?: string
  name?: string
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  value?: string
  required?: boolean
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const controlled = checked !== undefined
  return (
    <input
      id={id}
      name={name}
      type="checkbox"
      value={value}
      required={required}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      {...(controlled
        ? { checked, onChange: (event) => onChange?.(event.target.checked) }
        : {
            defaultChecked,
            onChange: onChange ? (event) => onChange(event.target.checked) : undefined,
          })}
      className={cn(tickBoxClassName, className)}
    />
  )
}
