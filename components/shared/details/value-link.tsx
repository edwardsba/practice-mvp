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
        "relative inline-block max-w-full break-words [overflow-wrap:anywhere]",
        "after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']",
        linkTextClass
      )}
    >
      {children}
    </Link>
  )
}
