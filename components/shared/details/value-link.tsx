"use client"

import type { ReactNode } from "react"
import { Link } from "@/components/shared/page-link"

import { useLeadsNowhere } from "@/components/shared/panel-place"
import { linkTextClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** A saved value that goes to another page (DP-3, BT-5). In a panel over a document it is only read (PN-9). */
export function ValueLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  if (useLeadsNowhere()) return children
  return (
    <Link
      href={href}
      className={cn(
        "relative inline-block max-w-full break-words [overflow-wrap:anywhere]",
        "after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']",
        linkTextClass
      )}
    >
      {children}
    </Link>
  )
}
