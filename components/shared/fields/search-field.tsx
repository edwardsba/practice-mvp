"use client"

import { TextField } from "@/components/shared/fields/text-field"

/** Search box: the text box with a placeholder. The accessible name is the label. */
export function SearchField({
  id,
  label,
  value,
  defaultValue,
  onChange,
  placeholder,
  hint,
  error,
  hideLabel = true,
  name,
  className,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  hideLabel?: boolean
  name?: string
  className?: string
}) {
  return (
    <TextField
      id={id}
      label={label}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      placeholder={placeholder}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      name={name}
      type="search"
      className={className}
    />
  )
}
