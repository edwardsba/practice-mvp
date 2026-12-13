"use client"

import { useEffect, type RefObject } from "react"

/**
 * Starts a newly shown client step at the top of the page, and moves
 * keyboard focus to its title so screen readers announce the new step (AT-27).
 */
export function useScrollToTopOnMount(
  focusRef?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" })
    focusRef?.current?.focus({ preventScroll: true })
  }, [focusRef])
}
