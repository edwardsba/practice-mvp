"use server"

import { findList, type FindListAsk, type FindListName, type FoundList } from "@/lib/lists/find-lists"

/** A search, or "Show more". The words typed are sent this way so they are never in an address (PV-8). */
export async function searchFindList(name: FindListName, ask: FindListAsk): Promise<FoundList | null> {
  return findList(name, ask)
}
