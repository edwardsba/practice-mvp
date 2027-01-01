"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"

/** Asks again for what the panel we are in is showing. Nothing outside a panel. */
const AskAgain = createContext<() => void>(() => {})

export const useAskAgain = () => useContext(AskAgain)

/**
 * Round a panel's contents, when the panel asked for them itself. `refresh` from
 * `usePageMove` only reaches the page, so what is saved in the panel would not show in it
 * (PN-2). A panel in a panel asks for both.
 */
export function ShownAgain({ ask, children }: { ask: () => void; children: ReactNode }) {
  const under = useAskAgain()
  const both = useMemo(
    () => () => {
      ask()
      under()
    },
    [ask, under]
  )
  return <AskAgain.Provider value={both}>{children}</AskAgain.Provider>
}
