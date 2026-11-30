"use client"

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

import { currentSectionFromPositions } from "@/lib/section-current"

/**
 * Tracks which foldable section is under the sticky header on a one-page form
 * (Background interview, MSE, LRAMP). Chip taps pin the index until scroll settles.
 */
export function useScrollCurrentSection(input: {
  sectionCount: number
  /** Element id for section at index (e.g. interview-section-3). */
  sectionIdAt: (index: number) => string
  headerRef: RefObject<HTMLElement | null>
}) {
  const { sectionCount, sectionIdAt, headerRef } = input
  const [currentIndex, setCurrentIndex] = useState(0)
  const pinnedRef = useRef<number | null>(null)
  const rafRef = useRef(0)
  const pinClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const measureAndSet = useCallback(() => {
    if (sectionCount <= 0) {
      setCurrentIndex(0)
      return
    }
    const headerHeight = headerRef.current?.getBoundingClientRect().height ?? 0
    const scrollY = window.scrollY
    const sectionTops: number[] = []
    for (let i = 0; i < sectionCount; i++) {
      const el = document.getElementById(sectionIdAt(i))
      if (!el) {
        sectionTops.push(scrollY + headerHeight + i)
        continue
      }
      sectionTops.push(el.getBoundingClientRect().top + scrollY)
    }
    const next = currentSectionFromPositions({
      sectionTops,
      headerHeight,
      scrollY,
      viewportHeight: window.innerHeight,
      documentHeight: document.documentElement.scrollHeight,
      pinnedIndex: pinnedRef.current,
    })
    setCurrentIndex(next)
  }, [headerRef, sectionCount, sectionIdAt])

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
    scheduleMeasure()
    window.addEventListener("scroll", scheduleMeasure, { passive: true })
    window.addEventListener("resize", scheduleMeasure)
    const onScrollEnd = () => clearPin()
    window.addEventListener("scrollend", onScrollEnd)
    return () => {
      window.removeEventListener("scroll", scheduleMeasure)
      window.removeEventListener("resize", scheduleMeasure)
      window.removeEventListener("scrollend", onScrollEnd)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (pinClearTimerRef.current) clearTimeout(pinClearTimerRef.current)
    }
  }, [clearPin, scheduleMeasure])

  /** Mark a section current immediately and keep it until scroll settles. */
  function pinCurrent(index: number) {
    if (index < 0 || index >= sectionCount) return
    pinnedRef.current = index
    setCurrentIndex(index)
    if (pinClearTimerRef.current) clearTimeout(pinClearTimerRef.current)
    // Fallback when scrollend is missing (older Safari): clear after smooth scroll.
    pinClearTimerRef.current = setTimeout(() => {
      pinClearTimerRef.current = null
      clearPin()
    }, 800)
  }

  return { currentIndex, pinCurrent, remeasure: scheduleMeasure }
}
