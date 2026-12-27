"use client"

import { createContext, useContext } from "react"

/** The panel footer slot a form's ButtonRow portals into (PN-2). */
export const SidePanelFooterHostContext = createContext<{
  host: HTMLElement | null
  formId: string
  claim: () => void
  release: () => void
} | null>(null)

export function useSidePanelFooterHost() {
  return useContext(SidePanelFooterHostContext)
}
