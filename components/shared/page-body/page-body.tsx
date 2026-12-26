import { Children, Fragment, isValidElement, type ReactNode } from "react"

import { PageHeader } from "@/components/shared/page-header"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { pageBodyWidthClass } from "@/lib/ui/page-width"
import { cn } from "@/lib/utils"

function flatten(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = []
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === Fragment) {
      out.push(...flatten((child.props as { children?: ReactNode }).children))
      return
    }
    if (child == null || child === false || child === true) return
    out.push(child)
  })
  return out
}

/**
 * The page's one column and one stack (PG-3, PG-4).
 * The page passes its route. It passes nothing about look.
 * Fragments are opened, so their contents are spaced too.
 */
export function PageBody({
  page,
  children,
}: {
  page: PageRegistryKey
  children: ReactNode
}) {
  const items = flatten(children)
  const headerFirst = isValidElement(items[0]) && items[0].type === PageHeader
  return (
    <div
      data-page-body=""
      className={cn("flex flex-col", pageBodyWidthClass(page))}
    >
      {items.map((child, index) => (
        <div
          key={index}
          className={cn(
            index === 0 || (headerFirst && index === 1) ? undefined : "mt-4",
            "[&:not(:has(*))]:mt-0 [&:not(:has(*))]:hidden",
          )}
        >
          {child}
        </div>
      ))}
    </div>
  )
}
