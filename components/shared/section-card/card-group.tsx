import type { ReactNode } from "react"

import { CardCorner } from "@/components/shared/card-corner/card-corner"
import { CardCornerPlace, MessagePlace, MessageSlot } from "@/components/shared/messages/message-place"
import { sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { cn } from "@/lib/utils"
import { SubHeading } from "@/components/shared/section-card/headings"
import { type Title } from "@/lib/ui/title-words"

/**
 * A group inside a section card (PG-4). Optional small heading, then the
 * content, with a thin line between one group and the next.
 * No outline, no fill and no rounded corners.
 * The corner is the same small Edit as a card (PG-7).
 */
export function CardGroup({
  title,
  corner,
  highlighted,
  id,
  children,
}: {
  title?: ReactNode | Title
  corner?: ReactNode
  highlighted?: boolean
  id?: string
  children?: ReactNode
}) {
  return (
    <div
      id={id}
      className={cn(
        "min-w-0 space-y-4 border-t border-border pt-4 break-words first:border-t-0 first:pt-0 transition-colors duration-300",
        sectionSaveHighlightClass(Boolean(highlighted)),
      )}
    >
      <MessagePlace kind="card">
        {(title != null && title !== "") || corner ? (
          <div className="flex min-w-0 items-center justify-between gap-3">
            {title != null && title !== "" ? (
              <SubHeading fill>
                {title}
              </SubHeading>
            ) : (
              <span className="min-w-0" />
            )}
            {corner ? (
              <div className="shrink-0">
                <CardCornerPlace>
                  <CardCorner>{corner}</CardCorner>
                </CardCornerPlace>
              </div>
            ) : null}
          </div>
        ) : null}
        <MessageSlot />
        {children}
      </MessagePlace>
    </div>
  )
}
