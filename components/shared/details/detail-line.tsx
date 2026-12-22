"use client"

import { createContext, useContext, type ReactNode } from "react"

import { cn } from "@/lib/utils"

const WideLabelContext = createContext(false)

/**
 * A stack of detail lines (DP-1). `wideLabel` is the results table's wider
 * question column (DP-7) and is only for the results view.
 */
export function DetailList({
  children,
  wideLabel = false,
}: {
  children: ReactNode
  wideLabel?: boolean
}) {
  return (
    <WideLabelContext.Provider value={wideLabel}>
      <dl className="divide-y divide-border">{children}</dl>
    </WideLabelContext.Provider>
  )
}

/**
 * One saved detail (DP-1): label on the left, value on the right, on phones and computers.
 * `indent` keeps assessment follow-up questions indented (DP-7).
 */
export function DetailLine({
  label,
  value,
  action,
  indent = 0,
}: {
  label: ReactNode
  value: ReactNode
  action?: ReactNode
  indent?: 0 | 1 | 2
}) {
  const wideLabel = useContext(WideLabelContext)
  return (
    <div
      className={cn(
        "grid items-start gap-x-3 py-2.5",
        wideLabel
          ? "grid-cols-[minmax(0,58%)_minmax(0,1fr)]"
          : "grid-cols-[minmax(0,40%)_minmax(0,1fr)]"
      )}
    >
      <dt
        className={cn(
          "min-w-0 text-sm text-muted-foreground break-words [overflow-wrap:anywhere]",
          indent === 1 && "border-l-2 border-border/70 pl-3",
          indent >= 2 && "border-l-2 border-border/70 pl-6"
        )}
      >
        {label}
      </dt>
      <dd className="min-w-0 text-sm font-medium break-words [overflow-wrap:anywhere]">
        {action ? (
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
            <div className="min-w-0 flex-1">{value}</div>
            <div className="shrink-0">{action}</div>
          </div>
        ) : (
          value
        )}
      </dd>
    </div>
  )
}
