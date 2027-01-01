import type { ReactNode, Ref } from "react"

import { CardCorner } from "@/components/shared/card-corner/card-corner"
import { CardCornerPlace, MessagePlace, MessageSlot } from "@/components/shared/messages/message-place"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { problemBorderClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { titleShown, type Title } from "@/lib/ui/title-words"

/**
 * One section card (PG-4). The look ClientPanel had: 16 px padding, 16 px
 * between heading and body, 16 px semibold heading.
 * Pages pass words and a corner, never a look.
 */
export function SectionCard({
  title,
  corner,
  id,
  problem,
  screenOnly,
  highlighted,
  onOpen,
  openLabel,
  openButtonRef,
  children,
}: {
  title?: ReactNode | Title
  corner?: ReactNode
  id?: string
  problem?: boolean
  screenOnly?: boolean
  highlighted?: boolean
  /** The whole card opens something. It then holds no other control. */
  onOpen?: () => void
  /** What a screen reader says for a card that opens. */
  openLabel?: string
  /** Returns focus to the card after the panel it opened closes. */
  openButtonRef?: Ref<HTMLButtonElement>
  children?: ReactNode
}) {
  const showHeader = (title != null && title !== "") || Boolean(corner)
  return (
    <Card
      id={id}
      className={cn(
        "scroll-mt-24 gap-4 py-4 shadow-sm transition-colors duration-300",
        onOpen && "relative hover:bg-muted/50",
        problem && problemBorderClass,
        screenOnly && "no-print",
        sectionSaveHighlightClass(Boolean(highlighted)),
      )}
    >
      <MessagePlace kind="card">
        {showHeader ? (
          <CardHeader className="min-w-0 px-4 py-0">
            {title != null && title !== "" ? (
              <CardTitle className="min-w-0 text-base font-semibold">
                <h2 className="min-w-0 text-base font-semibold break-words [overflow-wrap:break-word]">
                  {titleShown(title) as ReactNode}
                </h2>
              </CardTitle>
            ) : (
              <span className="min-w-0 text-base font-semibold" />
            )}
            {corner ? (
              <CardCornerPlace>
                <CardCorner>{corner}</CardCorner>
              </CardCornerPlace>
            ) : null}
          </CardHeader>
        ) : null}
        {children != null ? (
          <CardContent className="min-w-0 space-y-4 px-4 break-words [overflow-wrap:anywhere]">
            <MessageSlot />
            {children}
          </CardContent>
        ) : (
          <MessageSlot />
        )}
        {onOpen ? (
          <button
            ref={openButtonRef}
            type="button"
            aria-label={openLabel}
            onClick={onOpen}
            className="absolute inset-0 w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        ) : null}
      </MessagePlace>
    </Card>
  )
}
