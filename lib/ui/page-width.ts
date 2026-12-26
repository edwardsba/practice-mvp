/**
 * Page column width from the page label (PG-3).
 * A page never chooses its own width.
 */

import {
  getPageEntry,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import type { PageType } from "@/lib/navigation/page-types"

const SHELL_WIDTH = new Set<PageType>([
  "overview:home",
  "overview:calendar",
  "list:practice-find",
  "list:practice-reference",
  "list:client-find",
])

/** True when the page stays as wide as AppShell. */
export function pageUsesShellWidth(type: PageType): boolean {
  return SHELL_WIDTH.has(type)
}

/** The column class for a registered page. A missing label is a type error. */
export function pageBodyWidthClass(page: PageRegistryKey): string {
  const type = getPageEntry(page).type
  return pageUsesShellWidth(type)
    ? "w-full min-w-0"
    : "mx-auto w-full min-w-0 max-w-3xl"
}
