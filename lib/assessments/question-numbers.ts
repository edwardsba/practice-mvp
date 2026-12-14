/**
 * Display-only question numbers (AT-10, AT-11).
 * Derived from element order; never stored.
 */

export type QuestionNumberElement = {
  elementKey: string
  elementType: string
  displayOrder: number
  /** Section / group label; null or empty = ungrouped (questionnaires). */
  groupLabel?: string | null
  /** Subheading within a section; does not restart numbering (AT-11). */
  subgroupLabel?: string | null
  parentElementKey?: string | null
}

export type QuestionNumber = {
  elementKey: string
  /** Form display, e.g. "3" or "3.1". */
  short: string
  /** Results / reports, e.g. "3" or "C3.1". */
  full: string
  /** Section letter A–Z when lettered; null for questionnaires / ungrouped. */
  sectionLetter: string | null
}

const UNNUMBERED_TYPES = new Set(["note"])

function sectionLetterAt(index: number): string {
  // A–Z then AA… if ever needed
  let n = index
  let label = ""
  do {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return label
}

function isNumbered(element: QuestionNumberElement): boolean {
  if (UNNUMBERED_TYPES.has(element.elementType)) return false
  // Headings aren't a form element type today; notes cover "instructions" display.
  return true
}

/**
 * Assign short and full question numbers for a definition's elements.
 * - Questionnaires (no distinct sections): 1, 2, 3…
 * - Lettered sections: numbering restarts at 1 in each section; subheadings don't
 * - Sub-questions: dotted suffixes at each depth (3.1, 3.1.1)
 */
export function assignQuestionNumbers(
  elements: readonly QuestionNumberElement[],
  visibleKeys?: ReadonlySet<string>
): Map<string, QuestionNumber> {
  const ordered = [...elements].sort((a, b) => a.displayOrder - b.displayOrder)
  const byKey = new Map(ordered.map((el) => [el.elementKey, el]))

  const sectionOrder: string[] = []
  const sectionIndex = new Map<string, number>()
  for (const el of ordered) {
    const label = el.groupLabel?.trim() || ""
    if (!label) continue
    if (sectionIndex.has(label)) continue
    sectionIndex.set(label, sectionOrder.length)
    sectionOrder.push(label)
  }
  const lettered = sectionOrder.length > 0

  const result = new Map<string, QuestionNumber>()
  const topCounters = new Map<string, number>() // section key → next top number
  const childCounters = new Map<string, number>() // parentKey → next child index

  function sectionKeyFor(el: QuestionNumberElement): string {
    if (!lettered) return ""
    return el.groupLabel?.trim() || ""
  }

  function letterFor(el: QuestionNumberElement): string | null {
    if (!lettered) return null
    const key = sectionKeyFor(el)
    if (!key) return null
    const idx = sectionIndex.get(key)
    if (idx === undefined) return null
    return sectionLetterAt(idx)
  }

  function numberFor(el: QuestionNumberElement): QuestionNumber | null {
    if (!isNumbered(el)) return null
    if (visibleKeys && !visibleKeys.has(el.elementKey)) return null
    if (result.has(el.elementKey)) return result.get(el.elementKey) ?? null

    const parentKey = el.parentElementKey?.trim() || null
    if (parentKey) {
      const parentEl = byKey.get(parentKey)
      if (!parentEl) {
        // Orphan parent reference: treat as top-level
      } else {
        const parentNum = numberFor(parentEl)
        if (!parentNum) return null
        if (visibleKeys && !visibleKeys.has(el.elementKey)) return null
        const next = (childCounters.get(parentKey) ?? 0) + 1
        childCounters.set(parentKey, next)
        const short = `${parentNum.short}.${next}`
        const letter = letterFor(el) ?? parentNum.sectionLetter
        const full = letter ? `${letter}${short}` : short
        const entry: QuestionNumber = {
          elementKey: el.elementKey,
          short,
          full,
          sectionLetter: letter,
        }
        result.set(el.elementKey, entry)
        return entry
      }
    }

    const sKey = sectionKeyFor(el)
    const next = (topCounters.get(sKey) ?? 0) + 1
    topCounters.set(sKey, next)
    const short = String(next)
    const letter = letterFor(el)
    const full = letter ? `${letter}${short}` : short
    const entry: QuestionNumber = {
      elementKey: el.elementKey,
      short,
      full,
      sectionLetter: letter,
    }
    result.set(el.elementKey, entry)
    return entry
  }

  for (const el of ordered) {
    numberFor(el)
  }

  return result
}

export function questionNumberOf(
  numbers: Map<string, QuestionNumber>,
  elementKey: string
): QuestionNumber | null {
  return numbers.get(elementKey) ?? null
}
