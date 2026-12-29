"use client"

import { createContext, useContext } from "react"

/** True at the foot of a full-size view, where the content needs the height (BT-12). */
export const OneLineRowContext = createContext(false)

export function useOneLineRow(): boolean {
  return useContext(OneLineRowContext)
}
