"use client"

import { createContext, useContext, type ReactNode } from "react"

import type { TreeAddChoice } from "@/lib/client-background/tree-add"

/**
 * A relative's history sits under that person on Background (IV-10). The family history owns
 * the entries and their panel; the relationship and caregiver trees only ask for a person's lines.
 */
export type PersonHistory = {
  /** What is recorded about this person, or null. */
  linesOf: (personId: string) => ReactNode
  /** What ⊕ beside a person offers. Null when nothing can be added. */
  choices: TreeAddChoice[] | null
  add: (personId: string, choiceId: string) => void
}

const PersonHistoryContext = createContext<PersonHistory | null>(null)

export const PersonHistoryProvider = PersonHistoryContext.Provider

/** Null in the interview, where family history has a section of its own. */
export function usePersonHistory(): PersonHistory | null {
  return useContext(PersonHistoryContext)
}
