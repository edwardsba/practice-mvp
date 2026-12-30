/**
 * RecordList design from the page label (LS-1).
 * The page never chooses slim rows, cards or a table.
 */

import type { PageType } from "@/lib/navigation/page-types"
import { InternalError } from "@/lib/ui/user-message"

export type RecordListPhoneDesign = "slim" | "cards"
export type RecordListWideDesign = "table" | "cards"

export type RecordListDesign = {
  phone: RecordListPhoneDesign
  wide: RecordListWideDesign
}

const FIND: RecordListDesign = { phone: "slim", wide: "table" }
const REFERENCE: RecordListDesign = { phone: "cards", wide: "table" }
const NESTED: RecordListDesign = { phone: "cards", wide: "table" }
const HOME: RecordListDesign = { phone: "cards", wide: "cards" }

/**
 * Design for a page label. Returns null when RecordList must not be used
 * (the client's claims page keeps its folding cards).
 */
export function recordListDesign(type: PageType): RecordListDesign | null {
  if (type === "list:practice-find" || type === "list:client-find") return FIND
  if (type === "list:practice-reference") return REFERENCE
  if (type === "overview:home") return HOME
  if (
    type === "overview:calendar" ||
    type === "details:entity" ||
    type === "details:section" ||
    type === "details:record" ||
    type === "document:read" ||
    type === "document:write"
  ) {
    return NESTED
  }
  return null
}

export function recordListDesignOrThrow(type: PageType, page: string): RecordListDesign {
  const design = recordListDesign(type)
  if (!design) {
    throw new InternalError(`RecordList cannot draw ${page} (${type})`)
  }
  return design
}
