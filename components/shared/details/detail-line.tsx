"use client"

import { createContext, useContext, type ReactNode } from "react"

import { EmptyValue } from "@/components/shared/details/empty-value"
import { EmptyLine } from "@/components/shared/messages"
import { cn } from "@/lib/utils"

const WideLabelContext = createContext(false)
const InDetailListContext = createContext(false)

/**
 * A stack of detail lines (DP-1). `wideLabel` is the results table's wider
 * question column (DP-7) and is only for the results view.
 */
export function DetailList({
  children,
  wideLabel = false,
  empty,
}: {
  children?: ReactNode
  wideLabel?: boolean
  empty?: string
}) {
  const hasChildren = present(children)
  return (
    <WideLabelContext.Provider value={wideLabel}>
      <InDetailListContext.Provider value={true}>
        {hasChildren ? (
          <dl className="divide-y divide-border [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
            {children}
          </dl>
        ) : empty ? (
          <EmptyLine>{empty}</EmptyLine>
        ) : null}
      </InDetailListContext.Provider>
    </WideLabelContext.Provider>
  )
}

function present(node: ReactNode): boolean {
  return node != null && node !== false && node !== ""
}

/**
 * One saved detail (DP-1): label on the left, value on the right, on phones and computers.
 * A value that is empty says "Not recorded" by itself (DP-2). A line given no value at all,
 * or no label, spans the full width.
 * An action sits on its own line underneath.
 * `indent` keeps assessment follow-up questions indented (DP-7).
 */
export function DetailLine({
  label,
  value,
  action,
  indent = 0,
}: {
  label?: ReactNode
  value?: ReactNode
  action?: ReactNode
  indent?: 0 | 1 | 2
}) {
  const wideLabel = useContext(WideLabelContext)
  const inList = useContext(InDetailListContext)
  const hasLabel = present(label)
  const nothing = value === null || (typeof value === "string" && ["", "—"].includes(value.trim()))
  const hasValue = nothing || present(value)
  const spanBoth = hasLabel !== hasValue

  const row = (
    <div
      className={cn(
        "grid items-start gap-x-3 py-2.5",
        wideLabel
          ? "grid-cols-[minmax(0,58%)_minmax(0,1fr)]"
          : "grid-cols-[minmax(0,40%)_minmax(0,1fr)]"
      )}
    >
      {hasLabel ? (
        <dt
          className={cn(
            "min-w-0 text-sm text-muted-foreground break-words [overflow-wrap:anywhere]",
            spanBoth && "col-span-2",
            indent === 1 && "border-l-2 border-border/70 pl-3",
            indent >= 2 && "border-l-2 border-border/70 pl-6"
          )}
        >
          {label}
        </dt>
      ) : null}
      {hasValue ? (
        <dd
          className={cn(
            "min-w-0 text-sm font-medium break-words [overflow-wrap:anywhere]",
            spanBoth && "col-span-2"
          )}
        >
          {nothing ? <EmptyValue /> : value}
        </dd>
      ) : null}
      {action ? (
        <dd className="col-span-2 mt-2 min-w-0 text-sm font-medium break-words [overflow-wrap:anywhere]">
          {action}
        </dd>
      ) : null}
    </div>
  )

  if (inList) return row
  return <dl>{row}</dl>
}
