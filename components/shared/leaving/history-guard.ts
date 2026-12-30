"use client"

import { hasUnsaved, letUnsavedGo } from "@/components/shared/leaving/unsaved"

/**
 * The browser's Back can't be stopped, only noticed. So while something isn't
 * saved, the page has a second history entry: Back takes that one away, and the
 * question can be asked while the page is still there.
 */
const MARK = "leaveGuard"

/** The address the spare entry was made on, which is the page's own entry's too. */
let guarded: string | null = null
/** `clearHistoryGuard` is taking the entry away itself. */
let clearing: (() => void) | null = null

const onMark = (state: unknown) =>
  Boolean(state && typeof state === "object" && (state as Record<string, unknown>)[MARK])
const guardsThisPage = () => guarded !== null && new URL(guarded).pathname === window.location.pathname

export const isGuarded = () => guardsThisPage() && onMark(window.history.state)

export function guardHistory() {
  if (isGuarded()) return
  window.history.pushState({ [MARK]: true }, "")
  guarded = window.location.href
}

/** What the browser's Back should do now. `ask`: the page is still here, and something isn't saved. */
export function afterBack(state: unknown): "ask" | "nothing" {
  if (clearing) {
    const done = clearing
    clearing = null
    done()
    return "nothing"
  }
  if (onMark(state)) {
    // Back from a later page onto the spare entry: go on to the page itself.
    if (!hasUnsaved()) window.history.back()
    return "nothing"
  }
  // A link to a part of the page says so here as well, and leaves nothing.
  if (!guardsThisPage() || guarded !== window.location.href) return "nothing"
  guarded = null
  if (hasUnsaved()) return "ask"
  window.history.back()
  return "nothing"
}

/**
 * Takes the spare entry away, before the app replaces this page with another. Without
 * this, Back from the new page would find the old one again.
 */
export async function clearHistoryGuard(): Promise<void> {
  letUnsavedGo()
  if (!isGuarded()) return
  await new Promise<void>((resolve) => {
    clearing = resolve
    guarded = null
    window.history.back()
    // A browser that says nothing doesn't hold up what comes next.
    setTimeout(() => {
      clearing = null
      resolve()
    }, 500)
  })
}
