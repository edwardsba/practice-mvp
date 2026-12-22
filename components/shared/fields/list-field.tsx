"use client"

import { TextField } from "@/components/shared/fields/text-field"
import { Button } from "@/components/ui/button"

/**
 * List you add to: a text box with Remove beside each, and "+ Add another" underneath.
 */
export function ListField({
  id,
  label,
  values,
  onChange,
  name,
  placeholder,
  hideLabel,
  disabled,
  addLabel = "+ Add another",
  startWithEmpty = false,
}: {
  id: string
  label: string
  values: string[]
  onChange: (next: string[]) => void
  name?: string
  placeholder?: string
  hideLabel?: boolean
  disabled?: boolean
  addLabel?: string
  /** Assessment short-answer lists start with one empty box. */
  startWithEmpty?: boolean
}) {
  const rows = values.length === 0 && startWithEmpty ? [""] : values

  function updateAt(index: number, value: string) {
    const next = [...rows]
    next[index] = value
    onChange(next)
  }

  function removeAt(index: number) {
    const next = rows.filter((_, i) => i !== index)
    onChange(startWithEmpty && next.length === 0 ? [""] : next)
  }

  return (
    <div className="space-y-2">
      {hideLabel ? null : <p className="text-sm font-medium">{label}</p>}
      {rows.map((value, index) => (
        <div key={`${id}-${index}`} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              id={index === 0 ? id : `${id}-${index}`}
              label={rows.length > 1 ? `${label} ${index + 1}` : label}
              hideLabel
              name={name}
              value={value}
              disabled={disabled}
              placeholder={placeholder}
              onChange={(next) => updateAt(index, next)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0"
            disabled={disabled}
            onClick={() => removeAt(index)}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={disabled}
        onClick={() => onChange([...rows, ""])}
      >
        {addLabel}
      </Button>
    </div>
  )
}
