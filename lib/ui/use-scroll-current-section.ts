"use client"

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

import { currentSectionFromViewport } from "@/lib/section-current"

/**
 * Tracks which foldable section is under the sticky header on a one-page form
 * (Background interview, MSE, LRAMP). Chip taps pin the index until scroll settles.
 */
export function useScrollCurrentSection(input: {
  sectionCount: number
  /** Element id for section at index (e.g. interview-section-3). */
  sectionIdAt: (index: number) => string
  headerRef: RefObject<HTMLElement | null>
  /** Optional callback fired when scroll/pin changes the active section index. */
  onIndexChange?: (nextIndex: number, prevIndex: number) => void
}) {
  const { sectionCount, sectionIdAt, headerRef, onIndexChange } = input
  const [currentIndex, setCurrentIndex] = useState(0)
  const currentIndexRef = useRef(0)
  const onIndexChangeRef = useRef(onIndexChange)
  useEffect(() => {
    onIndexChangeRef.current = onIndexChange
  }, [onIndexChange])
  const pinnedRef = useRef<number | null>(null)
  const pinnedAtRef = useRef(0)
  const rafRef = useRef(0)
  const pinClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearPinRef = useRef<() => void>(() => {})
  const scheduleMeasureRef = useRef<() => void>(() => {})

  const commitIndex = useCallback((next: number) => {
    const prev = currentIndexRef.current
    if (next !== prev) {
      currentIndexRef.current = next
      setCurrentIndex(next)
      onIndexChangeRef.current?.(next, prev)
    }
  }, [])

  const measureAndSet = useCallback(() => {
    if (sectionCount <= 0) {
      commitIndex(0)
      return
    }
    const headerBox = headerRef.current?.getBoundingClientRect()
    const headerHeight = headerBox?.height ?? 0
    const scrollY =
      window.scrollY ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0
    const viewportHeight = window.innerHeight
    const documentHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    )
    const sectionTops: number[] = []
    for (let i = 0; i < sectionCount; i++) {
      const el = document.getElementById(sectionIdAt(i))
      if (!el) {
        sectionTops.push(headerHeight + i)
        continue
      }
      sectionTops.push(el.getBoundingClientRect().top)
    }
    const atBottom =
      documentHeight > viewportHeight + 1 &&
      scrollY > 0 &&
      scrollY + viewportHeight >= documentHeight - 1
    const next = currentSectionFromViewport({
      sectionTops,
      headerHeight: headerBox?.bottom ?? headerHeight,
      viewportHeight,
      atBottom,
      pinnedIndex: pinnedRef.current,
    })
    commitIndex(next)
  }, [commitIndex, headerRef, sectionCount, sectionIdAt])

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      measureAndSet()
    })
  }, [measureAndSet])

  const clearPin = useCallback(() => {
    if (pinClearTimerRef.current) {
      clearTimeout(pinClearTimerRef.current)
      pinClearTimerRef.current = null
    }
    if (pinnedRef.current == null) return
    pinnedRef.current = null
    scheduleMeasure()
  }, [scheduleMeasure])

  useEffect(() => {
    clearPinRef.current = clearPin
    scheduleMeasureRef.current = scheduleMeasure
  }, [clearPin, scheduleMeasure])

  useEffect(() => {
    const measure = () => scheduleMeasureRef.current()
    const onScroll = () => {
      // A lost timer must not keep the tapped chip current after the jump.
      if (
        pinnedRef.current != null &&
        Date.now() - pinnedAtRef.current >= 800
      ) {
        clearPinRef.current()
        return
      }
      measure()
    }
    const onScrollEnd = () => clearPinRef.current()
    measure()
    window.addEventListener("scroll", onScroll, { passive: true })
    document.addEventListener("scroll", onScroll, {
      passive: true,
      capture: true,
    })
    window.addEventListener("resize", measure)
    window.addEventListener("scrollend", onScrollEnd)
    document.addEventListener("scrollend", onScrollEnd, true)
    return () => {
      window.removeEventListener("scroll", onScroll)
      document.removeEventListener("scroll", onScroll, true)
      window.removeEventListener("resize", measure)
      window.removeEventListener("scrollend", onScrollEnd)
      document.removeEventListener("scrollend", onScrollEnd, true)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (pinClearTimerRef.current) clearTimeout(pinClearTimerRef.current)
    }
  }, [])

  /** Mark a section current immediately and keep it until scroll settles. */
  function pinCurrent(index: number) {
    if (index < 0 || index >= sectionCount) return
    pinnedRef.current = index
    pinnedAtRef.current = Date.now()
    commitIndex(index)
    if (pinClearTimerRef.current) clearTimeout(pinClearTimerRef.current)
    // Fallback when scrollend is missing (older Safari): clear after smooth scroll.
    pinClearTimerRef.current = setTimeout(() => {
      pinClearTimerRef.current = null
      clearPinRef.current()
    }, 800)
  }

  return { currentIndex, pinCurrent, remeasure: scheduleMeasure }
}
