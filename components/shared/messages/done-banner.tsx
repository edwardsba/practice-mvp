"use client"

import { X } from "lucide-react"
import { useEffect, useState, useSyncExternalStore } from "react"

import { IconButton } from "@/components/shared/buttons/icon-button"
import { doneBannerLook } from "@/lib/ui/message-look"

/** Long enough to read; × closes it sooner. */
export const DONE_BANNER_MS = 6000

type Done = { id: number; words: string }
let shown: Done | null = null
let lastId = 0
const listeners = new Set<() => void>()

function set(next: Done | null) {
  shown = next
  for (const listener of listeners) listener()
}

/** Kind 7 (MS-7): says something finished, over whatever page comes next. Never for a failure. */
export function showDone(words: string) {
  set({ id: ++lastId, words })
}

const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Drawn once, in the app's outermost layout, so it stays while the page under it changes. */
export function DoneBanner() {
  const done = useSyncExternalStore(listen, () => shown, () => null)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!done || held) return
    const timer = window.setTimeout(() => set(null), DONE_BANNER_MS)
    return () => window.clearTimeout(timer)
  }, [done, held])

  function close() {
    setHeld(false)
    set(null)
  }

  return (
    // In the gap between the header and the back arrow, so both can still be tapped.
    <div className="no-print pointer-events-none fixed inset-x-0 top-13 z-[60] flex justify-center px-2">
      <div
        className={done ? doneBannerLook : undefined}
        onPointerEnter={(event) => setHeld(event.pointerType === "mouse")}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {/* Always there, so a screen reader says what is put in it. */}
        <p role="status" className="min-w-0 flex-1">
          {done?.words}
        </p>
        {done ? (
          <span className="shrink-0">
            <IconButton name="Close message" onClick={close}>
              <X className="size-4" aria-hidden="true" />
            </IconButton>
          </span>
        ) : null}
      </div>
    </div>
  )
}
