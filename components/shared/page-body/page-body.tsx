import type { ReactNode } from "react"

import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { pageBodyWidthClass } from "@/lib/ui/page-width"
import { cn } from "@/lib/utils"

/**
 * The page's one column and one stack (PG-3, PG-4).
 * The page passes its route. It passes nothing about look.
 * Whatever is drawn here is spaced, even when several parts come from one component.
 */
export function PageBody({
  page,
  children,
}: {
  page: PageRegistryKey
  children: ReactNode
}) {
  return (
    <div data-page-body="" className={cn("space-y-4", pageBodyWidthClass(page))}>
      {children}
    </div>
  )
}
