"use client"

import { useEffect, useRef } from "react"

/** Tells the record panel once for each save, whatever else is drawn afterwards. */
export function useSavedRecord(id: string | undefined, onSaved: (id: string) => void) {
  const told = useRef<string | undefined>(undefined)
  const tell = useRef(onSaved)
  useEffect(() => {
    tell.current = onSaved
  })
  useEffect(() => {
    if (!id || told.current === id) return
    told.current = id
    tell.current(id)
  }, [id])
}
