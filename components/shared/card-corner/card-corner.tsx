import type { ReactNode } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { CardAction } from "@/components/ui/card"

/** 28 px look, 44 px tap area. The shared corner is the only place that sets this. */
const cornerControlClass =
  "relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"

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
    <Button asChild variant="outline" size="sm" className={`${cornerControlClass} h-auto min-h-7 min-w-0 max-w-full shrink whitespace-normal`}>
      <Link href={href}>{children}</Link>
    </Button>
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
    <Button
      type={type}
      variant="outline"
      size="sm"
      className={`${cornerControlClass} h-auto min-h-7 min-w-0 max-w-full shrink whitespace-normal`}
      onClick={onClick}
    >
      {children}
    </Button>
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
    <Button asChild variant="outline" size="sm" className={cornerControlClass}>
      <Link href={href}>{children}</Link>
    </Button>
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
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cornerControlClass}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
