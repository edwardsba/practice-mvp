"use client"

import { createContext, useContext, type ReactNode } from "react"
import { usePathname } from "next/navigation"

import { matchRegistryKey, getPageEntry } from "@/lib/navigation/page-registry"
import { isWorkedOn } from "@/lib/navigation/page-types"

/**
 * Where a record's details are drawn (PN-9). `SidePanel` works it out from the page
 * underneath, so no record and no page can choose differently.
 */
export type PanelPlace = "page" | "panel" | "panel over a document"

const PlaceContext = createContext<PanelPlace>("page")

export function placeOver(pathname: string | null): PanelPlace {
  const page = pathname ? matchRegistryKey(pathname) : null
  return page && isWorkedOn(getPageEntry(page).type) ? "panel over a document" : "panel"
}

/** Only `SidePanel` draws this. */
export function PanelPlaceProvider({ children }: { children: ReactNode }) {
  return <PlaceContext.Provider value={placeOver(usePathname())}>{children}</PlaceContext.Provider>
}

export function usePanelPlace(): PanelPlace {
  return useContext(PlaceContext)
}

/** Over a document you're working on, nothing in a panel leads away from it. */
export function useLeadsNowhere(): boolean {
  return usePanelPlace() === "panel over a document"
}

/** What only a record's own page shows, such as the lists of other records it is linked to. */
export function useOnItsOwnPage(): boolean {
  return usePanelPlace() === "page"
}

/** A line that is only there to take you somewhere else. */
export function LeadsAway({ children }: { children: ReactNode }) {
  return useLeadsNowhere() ? null : children
}
