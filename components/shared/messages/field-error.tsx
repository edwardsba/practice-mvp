"use client"

import { fieldErrorLook } from "@/lib/ui/message-look"

/**
 * Kind 1. Drawn only by Field and the date fields.
 * One red line under the field. Announced as it appears.
 */
export function FieldError({
  id,
  children,
}: {
  id?: string
  children: string
}) {
  const text = children.trim()
  if (!text) return null
  return (
    <p id={id} className={fieldErrorLook} role="alert">
      {text}
    </p>
  )
}
