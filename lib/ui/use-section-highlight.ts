"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import {
  SECTION_SAVE_HIGHLIGHT_MS,
  sectionSaveHighlightClass,
} from "@/lib/ui/section-form-panel"

/**
 * Briefly highlights a section or row after a section form saves (FM-13).
 * Uses an existing status-colours token and clears automatically after ~1.5 s.
 */
export function useSectionHighlight(durationMs = SECTION_SAVE_HIGHLIGHT_MS) {
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const triggerHighlight = useCallback(
    (key: string) => {
      clearTimer()
      setHighlightedKey(key)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        setHighlightedKey((current) => (current === key ? null : current))
      }, durationMs)
    },
    [clearTimer, durationMs]
  )

  useEffect(() => clearTimer, [clearTimer])

  const isHighlighted = useCallback(
    (key: string) => highlightedKey === key,
    [highlightedKey]
  )

  const highlightClass = useCallback(
    (key: string) => sectionSaveHighlightClass(highlightedKey === key),
    [highlightedKey]
  )

  return { highlightedKey, triggerHighlight, isHighlighted, highlightClass }
}
