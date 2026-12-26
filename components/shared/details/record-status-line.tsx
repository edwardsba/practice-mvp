import type { ReactNode } from "react"

/**
 * One extra status, with its label in front (LS-6).
 * The label and the status stay on one line. Only a label too long for the card wraps.
 */
export function RecordStatusLine({
  label,
  status,
}: {
  label: string
  status: ReactNode
}) {
  return (
    <span className="mt-1 flex max-w-full items-center gap-1 text-sm">
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0">{status}</span>
    </span>
  )
}
