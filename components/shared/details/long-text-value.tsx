import type { ReactNode } from "react"

import { EmptyValue } from "@/components/shared/details/empty-value"
import { cn } from "@/lib/utils"

/** Long saved text: a line of the same detail list (DP-4). */
export function LongTextValue({
  label,
  children,
}: {
  label?: string
  children?: ReactNode
}) {
  const empty =
    children == null ||
    children === false ||
    (typeof children === "string" && children.trim() === "")
  const showLabel = Boolean(label?.trim())

  return (
    <div className="min-w-0 py-2.5">
      {showLabel ? (
        <dt className="text-sm text-muted-foreground">{label}</dt>
      ) : null}
      <dd
        className={cn(
          "text-sm font-normal whitespace-pre-wrap break-words [overflow-wrap:anywhere]",
          showLabel && "mt-1"
        )}
      >
        {empty ? <EmptyValue /> : children}
      </dd>
    </div>
  )
}
