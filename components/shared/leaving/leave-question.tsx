"use client"

import { startTransition, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { afterBack, clearHistoryGuard, guardHistory, isGuarded } from "@/components/shared/leaving/history-guard"
import { tellOtherTabs } from "@/components/shared/leaving/handed-over"
import { useAskAgain } from "@/components/shared/leaving/shown-again"
import {
  countUnsavedAgain,
  hasUnsaved,
  letUnsavedGo,
  onUnsavedChange,
  saveUnsaved,
} from "@/components/shared/leaving/unsaved"
import { ConfirmDialog, discardChangesCopy } from "@/components/ui/confirm-dialog"
import { opensOverThisPage } from "@/lib/navigation/panel-url"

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

/** Opens a page. Standing on the spare entry, the page takes its place, so Back never stops there. */
function openPage(router: ReturnType<typeof useRouter>, href: string) {
  const to = new URL(href, window.location.href)
  const path = `${to.pathname}${to.search}${to.hash}`
  if (to.origin !== window.location.origin || to.pathname.startsWith("/api/")) window.location.assign(to.href)
  else if (isGuarded()) router.replace(path, placeOf(path))
  else router.push(path, placeOf(path))
}

/** A side panel opening over this page doesn't move it (PN-2). */
function placeOf(path: string): { scroll: false } | undefined {
  return opensOverThisPage(path, window.location.pathname) ? { scroll: false } : undefined
}

/**
 * The only way the app's own code opens another page (FM-17). Links and `Button href`
 * need none of this. A page picks what has happened to the words on it.
 */
export function usePageMove() {
  const router = useRouter()
  const askAgain = useAskAgain()
  return useMemo(
    () => ({
      /** The person tapped something that isn't a link. Asks first if something isn't saved. */
      ask(href: string) {
        if (askFirst && hasUnsaved()) askFirst(() => openPage(router, href))
        else openPage(router, href)
      },
      /** What was typed is saved, or kept for when the person comes back. */
      saved(href: string) {
        letUnsavedGo()
        openPage(router, href)
      },
      /** As `saved`, and Back doesn't return to this page. */
      async instead(href: string) {
        await clearHistoryGuard()
        router.replace(href, placeOf(href))
      },
      /** A side panel closed. The page under it stays, with fresh details, and Back never finds the panel again. */
      async closePanel(href: string) {
        await clearHistoryGuard()
        // At once, without waiting for the page: the same panel can then be opened again straight away.
        window.history.replaceState(null, "", href)
        // Then tell the router. Refreshing alone finds a page that isn't the one it remembers,
        // takes it for a new one, and goes to the top (PN-2).
        startTransition(() => {
          router.replace(href, { scroll: false })
          router.refresh()
        })
      },
      /** Something was saved: the page, and the panel it was saved in, show it. Nothing moves. */
      refresh() {
        askAgain()
        router.refresh()
      },
      /**
       * The client takes this device, and the practitioner is signed out of it (CP-14). A full
       * load, in place of this page, so nothing of the app is left behind in the tab.
       */
      async handOver(href: string) {
        letUnsavedGo()
        await clearHistoryGuard()
        tellOtherTabs()
        window.location.replace(href)
      },
      /** The same page, with a tidier address. Nothing on it is left. */
      samePage(href: string) {
        router.replace(href, { scroll: false })
      },
    }),
    [router, askAgain]
  )
}

/** How long Back gets to leave, before the page is taken to be the first in its tab. */
const BACK_LEAVES_MS = 700

/** Goes back once more. From a page with nothing before it, that is where its own back arrow leads. */
function goBack(router: ReturnType<typeof useRouter>) {
  const here = window.location.href
  window.history.back()
  setTimeout(() => {
    if (window.location.href !== here) return
    const arrow = document.querySelector<HTMLAnchorElement>("a[data-back-arrow]")
    router.replace(arrow ? `${arrow.pathname}${arrow.search}` : "/dashboard")
  }, BACK_LEAVES_MS)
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
    let saving = false
    /** A draft that saves itself is saved on the way out. Anything else is asked about. */
    async function ask(next: { go: () => void; stay?: () => void }) {
      if (saving) return
      saving = true
      const saved = await saveUnsaved().finally(() => {
        saving = false
      })
      if (saved) {
        letUnsavedGo()
        next.go()
        return
      }
      leave.current = next
      setOpen(true)
    }
    askFirst = (go) => void ask({ go })

    function onClick(event: MouseEvent) {
      const leaving = leavesFor(event)
      if (!leaving || !hasUnsaved()) return
      // Next's link and the menus all stop at this. Their own onClick still runs.
      event.preventDefault()
      const { href, link } = leaving
      if (link.closest('[role="menu"], [data-slot="sheet-content"]')) {
        link.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      }
      setTimeout(() => void ask({ go: () => openPage(router, href) }), 0)
    }

    function onPopState(event: PopStateEvent) {
      if (afterBack(event.state) !== "ask") return
      void ask({ go: () => goBack(router), stay: guardHistory })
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
    // Puts the mark back before a reload, so the page still knows where it stands.
    window.addEventListener("pagehide", isGuarded)
    const stopListening = onUnsavedChange(look)
    return () => {
      askFirst = null
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("click", look)
      document.removeEventListener("input", onInput)
      document.removeEventListener("change", onInput)
      window.removeEventListener("popstate", onPopState)
      window.removeEventListener("beforeunload", onBeforeUnload)
      window.removeEventListener("pagehide", isGuarded)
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
