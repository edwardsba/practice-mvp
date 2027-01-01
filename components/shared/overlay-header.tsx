"use client"

import type { ReactNode } from "react"
import { ArrowLeft, X } from "lucide-react"

import { IconButton } from "@/components/shared/buttons"
import { titleWords, type Title } from "@/lib/ui/title-words"

/**
 * One header for the side panel and the full-size view (PN-2).
 * The first line of the title is level with the middle of × or Back.
 */
export function OverlayHeader({
  title,
  titleId,
  summary,
  leading,
  isSecond = false,
  closeDisabled = false,
  onClose,
}: {
  title: Title
  titleId: string
  summary?: string
  leading?: ReactNode
  isSecond?: boolean
  closeDisabled?: boolean
  onClose: () => void
}) {
  return (
    <header className="flex shrink-0 items-start gap-3 border-b px-4 py-3">
      {isSecond ? (
        <>
          <IconButton name="Back" disabled={closeDisabled} onClick={onClose}>
            <ArrowLeft className="size-4" />
          </IconButton>
          {leading ? <div className="shrink-0">{leading}</div> : null}
          <div className="min-w-0 flex-1 pt-[calc((2.75rem-1lh)/2)]">
            <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
              {titleWords(title)}
            </h2>
            {summary ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{summary}</p> : null}
          </div>
        </>
      ) : (
        <>
          {leading ? <div className="flex h-11 shrink-0 items-center">{leading}</div> : null}
          <div className="min-w-0 flex-1 pt-[calc((2.75rem-1lh)/2)]">
            <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
              {titleWords(title)}
            </h2>
            {summary ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{summary}</p> : null}
          </div>
          <IconButton name="Close" disabled={closeDisabled} onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </>
      )}
    </header>
  )
}
