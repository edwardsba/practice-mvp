"use client"

import { useEffect, useRef, useState } from "react"

/**
 * When several actions can fail, show one error: the latest.
 * While any of them is pending, the row hides the error.
 */
export function useLatestError(
  errors: readonly (string | null | undefined)[],
): string | null {
  const previous = useRef<(string | null | undefined)[]>([])
  const [latest, setLatest] = useState<string | null>(null)
  const key = errors.map((error) => error ?? "").join("\u0001")

  useEffect(() => {
    let found: string | null = null
    errors.forEach((error, index) => {
      const text = error?.trim() || null
      const before = previous.current[index]?.trim() || null
      if (text && text !== before) found = text
    })
    previous.current = [...errors]
    if (found) setLatest(found)
    else if (errors.every((error) => !error?.trim())) setLatest(null)
    // The joined key is the change signal; errors is read inside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return latest
}
