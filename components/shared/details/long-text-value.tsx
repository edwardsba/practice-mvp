import type { ReactNode } from "react"

import { EmptyValue } from "@/components/shared/details/empty-value"

/** Long saved text: label above, full width, line breaks kept (DP-4). */
export function LongTextValue({
  label,
  children,
}: {
  label: string
  children?: ReactNode
}) {
  const empty =
    children == null ||
    children === false ||
    (typeof children === "string" && children.trim() === "")

  return (
    <div className="min-w-0 py-2.5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-normal whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
        {empty ? <EmptyValue /> : children}
      </div>
    </div>
  )
}
