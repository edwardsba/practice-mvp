"use client"

import { useEffect, useRef } from "react"

import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

export type DocumentTextKind = "ordinary" | "alert" | "note"

/**
 * Typing in a document. The practitioner types straight into the letter, with
 * no box around the paragraph. Used only inside a report document.
 *
 * The exclusion clause already used the attention text colour. That look is
 * kept here so the paragraph does not change. It is listed for Ben.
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

  const exclusion = label === "Exclusion clause"

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label}
      rows={1}
      className={cn(
        "w-full resize-none overflow-hidden whitespace-pre-wrap rounded-md border border-transparent bg-transparent p-0 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground",
        "hover:border-input/50 focus-visible:border-input focus-visible:ring-3 focus-visible:ring-ring/50",
        "print:border-none print:p-0 print:shadow-none",
        kind === "alert" && "font-medium text-destructive",
        kind === "note" && "text-muted-foreground",
        exclusion && statusColours.attention.text
      )}
    />
  )
}
