"use client"

import { createContext } from "react"

/** Says whether a form holds something that isn't saved. */
export type UnsavedCheck = () => boolean

/**
 * The record panel a form is in. Its `SaveForm` tells the panel how to know what has
 * changed, so no form works that out for itself (FM-17, PN-2).
 */
export const RecordFormChangesContext = createContext<((check: UnsavedCheck) => () => void) | null>(null)
