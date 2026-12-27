"use client"

import { statusLineLook } from "@/lib/ui/message-look"

/**
 * Kind 5. One small grey line where the person pressed. Announced politely.
 * Never replaces an error.
 */
export function StatusLine({ children }: { children?: string | null }) {
  const text = children?.trim()
  if (!text) return null
  return (
    <p className={statusLineLook} role="status">
      {text}
    </p>
  )
}
