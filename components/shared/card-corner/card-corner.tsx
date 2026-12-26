import type { ReactNode } from "react"
import Link from "next/link"

import { CardAction } from "@/components/ui/card"
import { cardCornerLook } from "@/lib/ui/button-look"

/**
 * Top-right corner of the card an Edit or menu belongs to (PG-7).
 * The visible control is 28 px. The tap area is 44 px. The heading height stays.
 */
export function CardCorner({ children }: { children: ReactNode }) {
  return (
    <CardAction className="flex min-h-0 min-w-0 max-w-full shrink-0 items-center justify-end gap-2 self-center">
      {children}
    </CardAction>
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
    <Link href={href} className={cardCornerLook}>
      {children}
    </Link>
  )
}

export function CardEditButton({
  children = "Edit",
  type = "button",
  onClick,
}: {
  children?: ReactNode
  type?: "button" | "submit"
  onClick?: () => void
}) {
  return (
    <button type={type} className={cardCornerLook} onClick={onClick}>
      {children}
    </button>
  )
}

/** A corner link that is not Edit, such as Open on the client page. */
export function CardCornerLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <Link href={href} className={cardCornerLook}>
      {children}
    </Link>
  )
}

/** A corner button that is not Edit, such as Expand on the client page. */
export function CardCornerButton({
  children,
  onClick,
  expanded,
}: {
  children: ReactNode
  onClick: () => void
  expanded?: boolean
}) {
  return (
    <button
      type="button"
      className={cardCornerLook}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
