"use client"

import { Children, useId, type ReactNode } from "react"

import { OpensArrow } from "@/components/shared/details/record-card"
import { Link } from "@/components/shared/page-link"
import { FoldBody, FoldHeading } from "@/components/shared/section-card/fold-heading"
import { titleShown, type Title } from "@/lib/ui/title-words"

/** The lines of a card (PG-13): thin lines between them, and no box round each one. */
export function CardLines({ children }: { children: ReactNode }) {
  return <div className="-my-2 divide-y divide-border">{Children.toArray(children)}</div>
}

/**
 * One line of a card (PG-13): what it is, then what matters about it in a few words.
 * With `href` it opens a page. Without, it folds open in place.
 */
export function CardLine({
  id,
  title,
  summary,
  status,
  ...line
}: {
  id?: string
  title: string | Title
  summary: ReactNode
  /** A badge beside the title. */
  status?: ReactNode
} & (
  | { href: string }
  | { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }
)) {
  const ownId = useId()
  const key = id ?? ownId
  const words = (
    <span className="min-w-0 flex-1 py-1">
      <span className="flex flex-wrap items-center gap-2">
        <span data-card-line="" className="min-w-0 text-sm font-semibold break-words">
          {titleShown(title) as ReactNode}
        </span>
        {status}
      </span>
      <span className="mt-0.5 block text-sm font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
        {summary}
      </span>
    </span>
  )

  if ("href" in line) {
    return (
      <div id={id} className="scroll-mt-24 py-1">
        <Link
          href={line.href}
          className="flex min-h-11 w-full items-center gap-3 rounded-md text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {words}
          <OpensArrow />
        </Link>
      </div>
    )
  }

  return (
    <div id={id} className="scroll-mt-24 py-1">
      <FoldHeading
        open={line.open}
        bodyId={`${key}-body`}
        headingId={`${key}-heading`}
        onToggle={() => line.onOpenChange(!line.open)}
      >
        {words}
      </FoldHeading>
      <FoldBody id={`${key}-body`} open={line.open} className="min-w-0 space-y-4 pt-2 pb-3">
        {line.children}
      </FoldBody>
    </div>
  )
}
