"use client"

import { createContext, useContext } from "react"

/** The side panel's save error, read by a ButtonRow in the footer (PN-2, MS-2). */
export const SidePanelErrorContext = createContext<{
  error: string | null
  pending: boolean
  claim: () => void
} | null>(null)

export function useSidePanelError() {
  return useContext(SidePanelErrorContext)
}
