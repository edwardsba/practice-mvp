"use client"

import { useEffect, useRef } from "react"

/**
 * What on the page isn't saved (FM-17). A form, a panel or a document says how to
 * tell, and `LeaveQuestion` asks once, whichever way the person leaves.
 */
type Check = () => boolean

const checks = new Set<Check>()
/** Let go of on purpose, until something is typed again. */
const letGo = new Set<Check>()
const listeners = new Set<() => void>()

export function hasUnsaved(): boolean {
  for (const check of checks) if (!letGo.has(check) && check()) return true
  return false
}

/** The person chose Discard, or what they typed is kept somewhere else. */
export function letUnsavedGo() {
  for (const check of checks) letGo.add(check)
}

/** Something was typed, so it counts again. */
export function countUnsavedAgain() {
  letGo.clear()
}

export function onUnsavedChange(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** True, or a way to tell, while leaving would lose something. */
export function useUnsaved(unsaved: boolean | Check) {
  const latest = useRef(unsaved)
  useEffect(() => {
    latest.current = unsaved
    for (const listener of listeners) listener()
  })
  useEffect(() => {
    const check = () => (typeof latest.current === "function" ? latest.current() : latest.current)
    checks.add(check)
    return () => {
      checks.delete(check)
      letGo.delete(check)
    }
  }, [])
}
