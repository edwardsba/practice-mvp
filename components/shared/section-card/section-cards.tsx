import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * The stack of section cards (PG-4): 16 px between cards.
 * Home's three small cards stay side by side on a wide screen.
 */
export function SectionCards({
  sideBySide,
  children,
}: {
  sideBySide?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        sideBySide ? "grid gap-4 lg:grid-cols-3" : "flex flex-col gap-4"
      )}
    >
      {children}
    </div>
  )
}
