"use client"

import { ListField } from "@/components/shared/fields"

/**
 * Assessment short-answer list: ListField starting with one empty box.
 * Blank entries are ignored by the rules layer.
 */
export function TextListInput({
  id,
  values,
  onChange,
  disabled,
}: {
  id: string
  values: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  error?: boolean
}) {
  return (
    <ListField
      id={id}
      label="Note"
      hideLabel
      values={values}
      onChange={onChange}
      disabled={disabled}
      startWithEmpty
      placeholder="Add a note"
    />
  )
}
