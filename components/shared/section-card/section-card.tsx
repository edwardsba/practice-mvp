import type { ReactNode } from "react"

import { CardCorner } from "@/components/shared/card-corner/card-corner"
import { CardCornerPlace, MessagePlace, MessageSlot } from "@/components/shared/messages/message-place"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { problemBorderClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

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
  children,
}: {
  title?: ReactNode
  corner?: ReactNode
  id?: string
  problem?: boolean
  screenOnly?: boolean
  highlighted?: boolean
  children?: ReactNode
}) {
  const showHeader = (title != null && title !== "") || Boolean(corner)
  return (
    <Card
      id={id}
      className={cn(
        "scroll-mt-24 gap-4 py-4 shadow-sm transition-colors duration-300",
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
                  {title}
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
      </MessagePlace>
    </Card>
  )
}
