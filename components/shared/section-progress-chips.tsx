"use client"

import { useEffect, useRef } from "react"

import {
  progressChipAriaLabel,
  sectionProgressClass,
  type SectionStatus,
} from "@/lib/section-status"
import { cn } from "@/lib/utils"

export function SectionProgressChips({
  sections,
  onSelect,
  className,
  compactScrollable = false,
  partBreakAfter,
}: {
  sections: SectionStatus[]
  onSelect: (section: SectionStatus) => void
  className?: string
  /**
   * One scrollable row of 36 px square chips (e.g. 14-section Background interview).
   * The active dark chip scrolls into view automatically.
   */
  compactScrollable?: boolean
  /** 1-based positions after which an extra 8 px part gap is inserted (e.g. [4, 12]). */
  partBreakAfter?: readonly number[]
}) {
  const chipRefs = useRef<Array<HTMLButtonElement | null>>([])
  const currentIndex = sections.findIndex((section) => section.isCurrent)

  useEffect(() => {
    if (!compactScrollable || currentIndex < 0) return
    const chip = chipRefs.current[currentIndex]
    chip?.scrollIntoView?.({ inline: "nearest", block: "nearest", behavior: "smooth" })
  }, [compactScrollable, currentIndex])

  const breakSet = partBreakAfter ? new Set(partBreakAfter) : null

  return (
    <div
      className={cn(
        compactScrollable
          ? "flex items-center gap-1 overflow-x-auto py-0.5"
          : "flex gap-2",
        className
      )}
    >
      {sections.map((section, index) => {
        const chipLabel = progressChipAriaLabel(section)
        const hasPartGapBefore = breakSet != null && breakSet.has(index)
        return (
          <button
            key={section.groupLabel}
            ref={(el) => {
              chipRefs.current[index] = el
            }}
            type="button"
            onClick={() => onSelect(section)}
            className={cn(
              compactScrollable
                ? "flex size-9 shrink-0 items-center justify-center rounded-md border text-xs font-semibold"
                : "flex h-11 min-h-11 flex-1 items-center justify-center rounded-md border px-1 text-sm font-semibold",
              hasPartGapBefore && "ml-2",
              sectionProgressClass(section)
            )}
            aria-label={chipLabel}
            title={chipLabel}
            aria-current={section.isCurrent ? "step" : undefined}
          >
            {section.letter}
          </button>
        )
      })}
    </div>
  )
}
