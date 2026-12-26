"use client"

import { createContext, useContext } from "react"

export const ButtonRowContext = createContext(false)

export function useButtonRowPending(): boolean {
  return useContext(ButtonRowContext)
}
