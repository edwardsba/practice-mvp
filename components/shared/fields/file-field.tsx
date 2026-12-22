"use client"

import { useId, useState, type ChangeEvent, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { cn } from "@/lib/utils"

/** File upload: bordered 44 px box with Choose file and the file name. */
export function FileField({
  id,
  label,
  hint,
  error,
  required,
  requiredMark,
  disabled,
  hideLabel,
  name,
  accept,
  multiple,
  onChange,
  action,
}: {
  id?: string
  label: string
  hint?: string
  error?: string | null
  required?: boolean
  requiredMark?: boolean
  disabled?: boolean
  hideLabel?: boolean
  name?: string
  accept?: string
  multiple?: boolean
  onChange?: (files: FileList | null) => void
  action?: ReactNode
}) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const [fileName, setFileName] = useState("")

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files
    if (!files || files.length === 0) {
      setFileName("")
    } else if (files.length === 1) {
      setFileName(files[0]?.name ?? "")
    } else {
      setFileName(`${files.length} files`)
    }
    onChange?.(files)
  }

  return (
    <Field
      id={fieldId}
      label={label}
      required={required}
      requiredMark={requiredMark}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      action={action}
    >
      {(control) => (
        <label
          htmlFor={fieldId}
          className={cn(
            "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-input px-3 text-base lg:text-sm",
            error && "border-destructive",
            disabled && "cursor-not-allowed"
          )}
        >
          <span className="shrink-0 font-medium">Choose file</span>
          <span className="min-w-0 truncate text-muted-foreground">
            {fileName || "No file chosen"}
          </span>
          <input
            {...control}
            id={fieldId}
            name={name}
            type="file"
            accept={accept}
            multiple={multiple}
            disabled={disabled}
            required={required}
            className="sr-only"
            onChange={handleChange}
          />
        </label>
      )}
    </Field>
  )
}
