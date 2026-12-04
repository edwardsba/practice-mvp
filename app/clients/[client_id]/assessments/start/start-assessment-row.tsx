import Link from "next/link"
import type { RefObject } from "react"

import { cn } from "@/lib/utils"

/**
 * One Start-list row: assessment name on the left; optional grey status,
 * Start link, or badge on the right. Supports pre-selection highlight (AS-7).
 */
export function StartAssessmentRow({
  name,
  href,
  onClick,
  status,
  badge,
  selected = false,
  selectableMode = false,
  disabled = false,
  rowRef,
}: {
  name: string
  href?: string
  onClick?: () => void
  /** Small grey status text on the right (e.g. "In progress", "Completed 2 Dec 2026"). */
  status?: string | null
  badge?: string
  selected?: boolean
  /** True when the Start page was opened with a valid `?preselect=`. */
  selectableMode?: boolean
  disabled?: boolean
  rowRef?: RefObject<HTMLLIElement | null>
}) {
  const rowClasses = cn(
    "flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors",
    selected
      ? "rounded-md border-2 border-foreground bg-muted/60"
      : "hover:bg-muted/40"
  )

  const rightContent = (
    <span className="flex shrink-0 items-center gap-3">
      {status ? (
        <span className="text-xs text-muted-foreground">{status}</span>
      ) : null}
      {!selectableMode && (href || onClick) ? (
        <span className="text-sm text-primary">Start</span>
      ) : null}
    </span>
  )

  if (onClick) {
    return (
      <li ref={rowRef}>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={selectableMode ? selected : undefined}
          className={cn(rowClasses, disabled && "opacity-60")}
          onClick={onClick}
        >
          <span className="min-w-0 flex-1 font-medium">{name}</span>
          {rightContent}
        </button>
      </li>
    )
  }

  if (href) {
    return (
      <li ref={rowRef}>
        <Link href={href} className={rowClasses}>
          <span className="min-w-0 flex-1 font-medium">{name}</span>
          {rightContent}
        </Link>
      </li>
    )
  }

  return (
    <li ref={rowRef} className="opacity-60">
      <div
        className="flex min-h-14 items-center justify-between gap-3 px-4 py-3"
        aria-disabled="true"
      >
        <span className="font-medium">{name}</span>
        <span className="shrink-0 rounded-md border px-2 py-0.5 text-xs">
          {badge ?? "Coming soon"}
        </span>
      </div>
    </li>
  )
}
