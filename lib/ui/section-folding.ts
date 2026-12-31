/**
 * Whether a page's cards may fold (PG-9).
 * The page label decides. A page never chooses.
 */

import {
  getPageEntry,
  matchRegistryKey,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import type { PageType } from "@/lib/navigation/page-types"
import { InternalError } from "@/lib/ui/user-message"

export type SectionFolding = "allowed" | "funding-only" | "not-allowed"

const ALLOWED = new Set<PageType>([
  "assessment:fill",
  "assessment:results",
  "details:section",
  "document:read",
  "document:write",
])

export function sectionFolding(type: PageType): SectionFolding {
  if (ALLOWED.has(type)) return "allowed"
  if (type === "list:client-reference") return "funding-only"
  return "not-allowed"
}

function pageType(page: string): PageType {
  const resolved = matchRegistryKey(page) as PageRegistryKey | null
  if (!resolved) {
    throw new InternalError(`A folding card cannot read the page ${page}`)
  }
  return getPageEntry(resolved).type
}

/** Throws when this page's label may not use FoldingCard. */
export function assertFoldingCardPage(page: string): void {
  if (sectionFolding(pageType(page)) !== "allowed") {
    throw new InternalError(`FoldingCard cannot fold ${page}`)
  }
}

/** Throws when this page's label may not use FundingFoldingCard. */
export function assertFundingFoldingCardPage(page: string): void {
  if (sectionFolding(pageType(page)) !== "funding-only") {
    throw new InternalError(`FundingFoldingCard cannot fold ${page}`)
  }
}
