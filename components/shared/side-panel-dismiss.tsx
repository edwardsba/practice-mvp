"use client"

import { createContext, useContext } from "react"

/** SidePanel's leave path: ×, Back, Cancel, outside and Escape (PN-2). */
export const SidePanelDismissContext = createContext<(() => void) | null>(null)

export function useSidePanelDismiss() {
  return useContext(SidePanelDismissContext)
}
