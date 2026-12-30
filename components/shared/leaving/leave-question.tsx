"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { afterBack, guardHistory, isGuarded } from "@/components/shared/leaving/history-guard"
import {
  countUnsavedAgain,
  hasUnsaved,
  letUnsavedGo,
  onUnsavedChange,
} from "@/components/shared/leaving/unsaved"
import { ConfirmDialog, discardChangesCopy } from "@/components/ui/confirm-dialog"

/** Where a tap on this link would take the page, or null when it stays where it is. */
function leavesFor(event: MouseEvent): { href: string; link: HTMLAnchorElement } | null {
  if (event.defaultPrevented || event.button !== 0) return null
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const link = (event.target as Element | null)?.closest?.("a[href]")
  if (!(link instanceof HTMLAnchorElement)) return null
  if (link.hasAttribute("download") || (link.target && link.target !== "_self")) return null
  const to = new URL(link.href, window.location.href)
  if (to.protocol !== "http:" && to.protocol !== "https:") return null
  const here = window.location
  if (to.origin === here.origin && to.pathname === here.pathname && to.search === here.search) return null
  return { href: link.href, link }
}

let askFirst: ((go: () => void) => void) | null = null

/** For a button that leaves the page. Asks first if something isn't saved. */
export function askBeforeLeaving(go: () => void) {
  if (askFirst && hasUnsaved()) askFirst(go)
  else go()
}

/**
 * The one question before a page is left with something unsaved (FM-17), however it
 * is left: a link, the menu, Back, Cancel, the browser's Back, or closing the tab.
 * It is drawn once, for the whole app. A page never asks for itself.
 */
export function LeaveQuestion() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  /** Taken once: by Discard, or by Keep editing. */
  const leave = useRef<{ go: () => void; stay?: () => void } | null>(null)

  useEffect(() => {
    function ask(next: { go: () => void; stay?: () => void }) {
      leave.current = next
      setOpen(true)
    }
    askFirst = (go) => ask({ go })

    function onClick(event: MouseEvent) {
      const leaving = leavesFor(event)
      if (!leaving || !hasUnsaved()) return
      // Next's link and the menus all stop at this. Their own onClick still runs.
      event.preventDefault()
      const { href, link } = leaving
      if (link.closest('[role="menu"], [data-slot="sheet-content"]')) {
        link.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      }
      const to = new URL(href)
      const go = () => {
        const path = `${to.pathname}${to.search}${to.hash}`
        if (to.origin !== window.location.origin || to.pathname.startsWith("/api/")) window.location.assign(href)
        else if (isGuarded()) router.replace(path)
        else router.push(path)
      }
      setTimeout(() => ask({ go }), 0)
    }

    function onPopState(event: PopStateEvent) {
      if (afterBack(event.state) !== "ask") return
      ask({ go: () => window.history.back(), stay: guardHistory })
    }

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsaved()) return
      event.preventDefault()
      event.returnValue = ""
    }

    let looking = false
    function look() {
      if (looking || isGuarded()) return
      looking = true
      setTimeout(() => {
        looking = false
        if (hasUnsaved()) guardHistory()
      }, 0)
    }
    function onInput() {
      countUnsavedAgain()
      look()
    }

    document.addEventListener("click", onClick, true)
    document.addEventListener("click", look)
    document.addEventListener("input", onInput)
    document.addEventListener("change", onInput)
    window.addEventListener("popstate", onPopState)
    window.addEventListener("beforeunload", onBeforeUnload)
    const stopListening = onUnsavedChange(look)
    return () => {
      askFirst = null
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("click", look)
      document.removeEventListener("input", onInput)
      document.removeEventListener("change", onInput)
      window.removeEventListener("popstate", onPopState)
      window.removeEventListener("beforeunload", onBeforeUnload)
      stopListening()
    }
  }, [router])

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (next) return
        leave.current?.stay?.()
        leave.current = null
        setOpen(false)
      }}
      {...discardChangesCopy()}
      onConfirm={() => {
        const go = leave.current?.go
        leave.current = null
        letUnsavedGo()
        go?.()
      }}
    />
  )
}
