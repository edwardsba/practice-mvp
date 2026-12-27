"use client"

import { createContext, useContext } from "react"

/** The panel footer slot a form's ButtonRow portals into (PN-2). */
export const SidePanelFooterHostContext = createContext<{
  host: HTMLElement | null
  formId: string
  title: string
  claim: () => void
  release: () => void
  /** False when the panel already draws its own footer. */
  acceptFormRows: boolean
} | null>(null)

export function useSidePanelFooterHost() {
  return useContext(SidePanelFooterHostContext)
}

/** Set while SidePanelFooter draws its row, so that row belongs in the footer. */
export const SidePanelFooterRowContext = createContext(false)
