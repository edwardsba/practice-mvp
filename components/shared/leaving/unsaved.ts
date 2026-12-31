"use client"

import { useEffect, useRef } from "react"

/**
 * What on the page isn't saved (FM-17). A form, a panel or a document says how to
 * tell, and `LeaveQuestion` asks once, whichever way the person leaves.
 */
type Check = () => boolean
type Save = () => Promise<boolean>

const checks = new Set<Check>()
/** Let go of on purpose, until something is typed again. */
const letGo = new Set<Check>()
/** What can be saved without asking: a draft that saves itself (DP-14). */
const savers = new Map<Check, Save>()
const listeners = new Set<() => void>()

export function hasUnsaved(): boolean {
  for (const check of checks) if (!letGo.has(check) && check()) return true
  return false
}

/**
 * Saves what saves itself, before the page is left. False when something is still
 * unsaved, so the person has to be asked.
 */
export async function saveUnsaved(): Promise<boolean> {
  const unsaved = [...checks].filter((check) => !letGo.has(check) && check())
  if (unsaved.some((check) => !savers.has(check))) return false
  const saved = await Promise.all(unsaved.map((check) => savers.get(check)!()))
  return saved.every(Boolean)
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
export function useUnsaved(unsaved: boolean | Check, save?: Save) {
  const latest = useRef(unsaved)
  const latestSave = useRef(save)
  const savesItself = Boolean(save)
  useEffect(() => {
    latest.current = unsaved
    latestSave.current = save
    for (const listener of listeners) listener()
  })
  useEffect(() => {
    const check = () => (typeof latest.current === "function" ? latest.current() : latest.current)
    checks.add(check)
    if (savesItself) savers.set(check, () => latestSave.current?.() ?? Promise.resolve(false))
    return () => {
      checks.delete(check)
      letGo.delete(check)
      savers.delete(check)
    }
  }, [savesItself])
}
