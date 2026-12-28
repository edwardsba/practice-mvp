import { formatDate } from "@/lib/dates/format"

/**
 * NV-5 back-label helpers. Labels always say where Back goes.
 */

/** Cut names longer than 32 characters with "…" (NV-5). */
export function truncateNavName(name: string, max = 32): string {
  const trimmed = name.trim()
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, max - 1)}…`
}

export function backLabel(destination: string): string {
  return `← Back to ${destination}`
}

export function datedRecordLabel(kind: string, date: string | Date | null | undefined): string {
  const formatted = formatDate(date)
  if (!formatted) return kind
  return `${kind}, ${formatted}`
}
