"use client"

import { hasUnsaved, letUnsavedGo } from "@/components/shared/leaving/unsaved"

/**
 * The browser's Back can't be stopped, only noticed. So while something isn't
 * saved, the page has a second history entry: Back takes that one away, and the
 * question can be asked while the page is still there.
 */
const MARK = "leaveGuard"

/** `clearHistoryGuard` is taking the entry away itself. */
let clearing: (() => void) | null = null

const onMark = (state: unknown) =>
  Boolean(state && typeof state === "object" && (state as Record<string, unknown>)[MARK])

/** The address of the page that is standing on its spare entry now, or null. A reloaded page may be on one. */
let guarded: string | null =
  typeof window !== "undefined" && onMark(window.history.state) ? window.location.href : null

/**
 * Whether this page is standing on its spare entry. Only Back or another page takes it
 * off, so it isn't read from the mark: the app writes its own notes over that after a
 * save. The mark is put back, for when someone comes Back to it from a later page.
 */
export function isGuarded(): boolean {
  if (guarded === null) return false
  if (guarded !== window.location.href) {
    // Another page is open. A link to a part of this one still has the entry behind it.
    if (guarded.split("#")[0] === window.location.href.split("#")[0]) return true
    guarded = null
    return false
  }
  if (!onMark(window.history.state)) window.history.replaceState({ ...window.history.state, [MARK]: true }, "")
  return true
}

export function guardHistory() {
  if (isGuarded()) return
  window.history.pushState({ [MARK]: true }, "")
  guarded = window.location.href
}

/** What the browser's Back should do now. `ask`: the page is still here, and something isn't saved. */
export function afterBack(state: unknown): "ask" | "nothing" {
  if (clearing) {
    clearing()
    return "nothing"
  }
  if (onMark(state)) {
    // Back from a later page onto the spare entry: go on to the page itself.
    if (hasUnsaved()) guarded = window.location.href
    else window.history.back()
    return "nothing"
  }
  // A link to a part of the page says so here as well, and leaves nothing.
  if (guarded === null || guarded !== window.location.href) return "nothing"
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
    // The router hears the same Back after this does, and opens the page it finds. What
    // comes next has to wait for that, or the router would undo it.
    const done = () => {
      clearing = null
      setTimeout(resolve, 0)
    }
    clearing = done
    guarded = null
    window.history.back()
    // A browser that says nothing doesn't hold up what comes next.
    setTimeout(() => {
      if (clearing === done) done()
    }, 500)
  })
}
