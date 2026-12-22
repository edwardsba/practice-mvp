import type { ReactNode } from "react"
import Link from "next/link"

import { linkTextClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** A saved value that goes to another page (DP-3, BT-5). */
export function ValueLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center break-words [overflow-wrap:anywhere]",
        linkTextClass
      )}
    >
      {children}
    </Link>
  )
}
