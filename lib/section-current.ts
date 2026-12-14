/**
 * Which section is "current" (dark progress chip) on a one-page long form.
 * Pure — no DOM. Callers measure tops / scroll and pass numbers.
 */

export type CurrentSectionPositions = {
  /** Document Y of each section's top edge, in display order. */
  sectionTops: readonly number[]
  /** Sticky header height (look line is top quarter of visible area under it). */
  headerHeight: number
  scrollY: number
  viewportHeight: number
  /** Full scrollable document height (e.g. documentElement.scrollHeight). */
  documentHeight: number
  /**
   * While a chip tap scroll is in flight, keep this index current
   * (before and during the scroll). Null/undefined → derive from positions.
   */
  pinnedIndex?: number | null
}

/**
 * Pick the current section index from measured positions.
 * - Top of page → first section.
 * - Mid-scroll → last section whose top has entered the top quarter of the
 *   visible area under the sticky header.
 * - Pinned chip → that index until the pin clears.
 * - Bottom of a scrollable page → last section still on screen
 *   (only when the page can scroll and scrollY > 0).
 */
export function currentSectionFromPositions(input: CurrentSectionPositions): number {
  const tops = input.sectionTops
  const count = tops.length
  if (count === 0) return 0

  const pinned = input.pinnedIndex
  if (pinned != null && pinned >= 0 && pinned < count) {
    return pinned
  }

  const scrollY = Math.max(0, input.scrollY)
  const viewportHeight = Math.max(0, input.viewportHeight)
  const documentHeight = Math.max(viewportHeight, input.documentHeight)
  const headerHeight = Math.max(0, input.headerHeight)

  // At the very top of the page (including folded short pages that fit in view): first section.
  if (scrollY === 0) return 0

  // At the very bottom of a scrollable page: last section still on screen.
  // Skip when the page fits in the viewport (folded short form) — otherwise
  // every position looks like "bottom" and we'd always pick the last section.
  const canScroll = documentHeight > viewportHeight + 1
  if (canScroll && scrollY > 0 && scrollY + viewportHeight >= documentHeight - 1) {
    const viewportBottom = scrollY + viewportHeight
    let lastOnScreen = 0
    for (let i = 0; i < count; i++) {
      if (tops[i]! < viewportBottom) lastOnScreen = i
    }
    return lastOnScreen
  }

  // Section in the top quarter of the visible area under the sticky header.
  const lookLine = scrollY + headerHeight + Math.max(0, viewportHeight - headerHeight) * 0.25
  let current = 0
  for (let i = 0; i < count; i++) {
    if (tops[i]! <= lookLine) current = i
    else break
  }
  return current
}

/**
 * Current section from viewport positions, so the chip follows the card in view
 * even when the page scroll offset is reported as 0.
 */
export function currentSectionFromViewport(input: {
  sectionTops: readonly number[]
  headerHeight: number
  viewportHeight: number
  atBottom: boolean
  pinnedIndex?: number | null
}): number {
  const tops = input.sectionTops
  const count = tops.length
  if (count === 0) return 0

  const pinned = input.pinnedIndex
  if (pinned != null && pinned >= 0 && pinned < count) return pinned

  const viewportHeight = Math.max(0, input.viewportHeight)
  const headerHeight = Math.max(0, input.headerHeight)

  if (input.atBottom) {
    let lastOnScreen = 0
    for (let i = 0; i < count; i++) {
      if (tops[i]! < viewportHeight) lastOnScreen = i
    }
    return lastOnScreen
  }

  const lookLine =
    headerHeight + Math.max(0, viewportHeight - headerHeight) * 0.25
  let current = 0
  for (let i = 0; i < count; i++) {
    if (tops[i]! <= lookLine) current = i
    else break
  }
  return current
}
