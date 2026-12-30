import Link from "next/link"
import type { ReactNode, RefObject } from "react"

import { ActionWithMessage } from "@/components/shared/messages"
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
  error,
  action,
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
  error?: string | null
  /** The chosen row's button, straight under it. */
  action?: ReactNode
  rowRef?: RefObject<HTMLLIElement | null>
}) {
  const rowClasses = cn(
    "flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors",
    selected
      ? "rounded-lg border border-primary bg-primary/5"
      : selectableMode
        ? "rounded-lg border border-input hover:bg-muted/60"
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
    const button = (
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selectableMode ? selected : undefined}
        className={cn(rowClasses, disabled && "opacity-60")}
        onClick={onClick}
      >
        {selectableMode ? (
          <span
            aria-hidden
            className={cn(
              "size-4 shrink-0 rounded-full border border-muted-foreground",
              selected && "border-primary bg-primary"
            )}
          />
        ) : null}
        <span className="min-w-0 flex-1 font-medium">{name}</span>
        {rightContent}
      </button>
    )
    return (
      <li ref={rowRef}>
        {error ? (
          <ActionWithMessage pending={disabled} error={error} control={button} />
        ) : (
          button
        )}
        {action ? <div className="p-4">{action}</div> : null}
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
