"use client"

import { useEffect, useRef } from "react"

import { statusColours } from "@/lib/ui/status-colours"
import { fieldDocumentLook } from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

export type DocumentTextKind = "ordinary" | "alert" | "note" | "attention"

/**
 * Typing in a document. The practitioner types straight into the letter, with
 * no box around the paragraph. Used only inside a report document.
 */
export function DocumentTextField({
  value,
  onChange,
  placeholder,
  kind = "ordinary",
  label,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  kind?: DocumentTextKind
  /** Accessible name, taken from the heading of the part being edited. Not visible. */
  label: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label}
      rows={1}
      className={cn(
        fieldDocumentLook,
        kind === "alert" && `font-medium ${statusColours.problem.text}`,
        kind === "note" && "text-muted-foreground",
        kind === "attention" && statusColours.attention.text
      )}
    />
  )
}
