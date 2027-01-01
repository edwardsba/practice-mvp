"use client"

import { useEffect } from "react"

const SIGNED_OUT = "signed-out-at"

/** The app's other tabs on this device show client details too. They close with this one. */
export function tellOtherTabs(): void {
  try {
    window.localStorage.setItem(SIGNED_OUT, String(Date.now()))
  } catch {
    // Storage is off. The other tabs close at their next tap.
  }
}

/**
 * In the app's frame. Once the client has this device (CP-14), no page of the app stays on
 * it: another tab loads again, and so does a page the browser kept for Back. Both then ask
 * for the password.
 */
export function ClosedWhenHandedOver() {
  useEffect(() => {
    const again = () => window.location.reload()
    function onStorage(event: StorageEvent) {
      if (event.key === SIGNED_OUT) again()
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) again()
    }
    window.addEventListener("storage", onStorage)
    window.addEventListener("pageshow", onPageShow)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("pageshow", onPageShow)
    }
  }, [])
  return null
}
