import type { ReactNode } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { CardAction } from "@/components/ui/card"

/**
 * Top-right corner of the card an Edit or menu belongs to (PG-7).
 * The tap area is 44 px without making the card heading taller.
 */
export function CardCorner({ children }: { children: ReactNode }) {
  return (
    <CardAction className="-my-2 flex items-center gap-2">{children}</CardAction>
  )
}

export function CardEditLink({
  href,
  children = "Edit",
}: {
  href: string
  children?: ReactNode
}) {
  return (
    <Button asChild variant="outline" size="sm" className="min-h-11">
      <Link href={href}>{children}</Link>
    </Button>
  )
}
