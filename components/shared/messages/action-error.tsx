"use client"

import { actionErrorLook } from "@/lib/ui/message-look"

/**
 * Kind 2. Drawn by ButtonRow, or beside the control pressed when there is no row.
 * One red line. Announced as it appears.
 */
export function ActionError({ children }: { children?: string | null }) {
  const text = children?.trim()
  if (!text) return null
  return (
    <p className={actionErrorLook} role="alert">
      {text}
    </p>
  )
}
