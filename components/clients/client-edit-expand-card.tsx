"use client"

import { useState, type ReactNode } from "react"

import { CardCorner, CardCornerButton } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"

/**
 * Client edit page only. Expand shows a form in place of the details.
 * Not a folding card. Moves to a side panel in a later round.
 */
export function ClientEditExpandCard({
  title,
  id,
  defaultExpanded,
  expandedContent,
  children,
}: {
  title: string
  id?: string
  defaultExpanded?: boolean
  expandedContent: ReactNode
  children: ReactNode
}) {
  const [expanded, setExpanded] = useState(Boolean(defaultExpanded))
  return (
    <SectionCard
      id={id}
      title={title}
      corner={
        <CardCorner>
          <CardCornerButton
            expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Collapse ⌃" : "Expand ⌄"}
          </CardCornerButton>
        </CardCorner>
      }
    >
      {expanded ? expandedContent : children}
    </SectionCard>
  )
}
