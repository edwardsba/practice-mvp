/**
 * Shared section/item status helpers for the assessment form and Background interview.
 * Pure — no database, no UI.
 *
 * Section colours (see AGENTS.md — Colours: one meaning each):
 * - not_started → neutral
 * - left (in progress) or to_confirm → attention
 * - done → done
 * - skipped → dashed muted
 */

import {
  currentProgressChipClass,
  statusColours,
} from "@/lib/ui/status-colours"

export type SectionStatusKind = "skipped" | "not_started" | "left" | "to_confirm" | "done"

export type SectionStatus = {
  groupLabel: string
  letter: string
  title: string
  status: SectionStatusKind
  /** Unanswered required questions (or required groups) still left. */
  left: number
  /** Pre-filled answers the practitioner has not yet confirmed. */
  toConfirm: number
  /**
   * Self-report client answers waiting for Use client's / Keep (interview Round AR).
   * When > 0 and questions are done, the pill reads "N client changes".
   */
  clientChanges?: number
  /**
   * Unsettled purple / yellow client lines on a section (Round BR.2).
   * When set alongside `left` (not-recorded rows), pill reads "{a} to answer · {c} to check".
   */
  toCheck?: number
  /**
   * Open warnings on a confirmed section (FM-11).
   * When status === "done" and warnings > 0, pill reads "Confirmed · N warning(s)".
   */
  warnings?: number
  /** Intake items waiting to be linked (Round IN.2b). */
  toLink?: number
  /**
   * True when any element in the section has a default-selection option
   * (used for "Confirmed" vs "Complete" done wording).
   */
  hasDefaults: boolean
  /**
   * Progress chips (PG-6): the section you're on. Dark current style wins over
   * status colours. Client forms: the page; one-page forms: the section in view.
   */
  isCurrent?: boolean
}

export type ItemStatusKind = "left" | "to_confirm" | "done"

/** One answered/unanswered item for aggregateSectionStatus. */
export type StatusItem = {
  /** False when the item has no value yet. */
  hasValue: boolean
  /** False when the value is carried over and not yet tapped. */
  confirmed: boolean
}

export function itemStatus(item: StatusItem): ItemStatusKind {
  if (!item.hasValue) return "left"
  if (!item.confirmed) return "to_confirm"
  return "done"
}

/**
 * Precedence:
 * - no answers at all → not_started
 * - any unanswered → left (in progress)
 * - else any to_confirm → to_confirm
 * - else done
 * Empty sections with no items are done — callers pass skipped separately.
 */
export function aggregateSectionStatus(
  items: readonly StatusItem[],
  options?: { hasDefaults?: boolean }
): Pick<SectionStatus, "status" | "left" | "toConfirm" | "hasDefaults"> {
  let left = 0
  let toConfirm = 0
  let answered = 0
  for (const item of items) {
    const status = itemStatus(item)
    if (status === "left") left += 1
    else {
      answered += 1
      if (status === "to_confirm") toConfirm += 1
    }
  }
  const hasDefaults = Boolean(options?.hasDefaults)
  if (items.length === 0) {
    return { status: "done", left: 0, toConfirm: 0, hasDefaults }
  }
  if (answered === 0) {
    return { status: "not_started", left, toConfirm: 0, hasDefaults }
  }
  if (left > 0) {
    return { status: "left", left, toConfirm: 0, hasDefaults }
  }
  if (toConfirm > 0) {
    return { status: "to_confirm", left: 0, toConfirm, hasDefaults }
  }
  return { status: "done", left: 0, toConfirm: 0, hasDefaults }
}

/** Short pill text for a section header. */
export function statusPillLabel(
  section: Pick<
    SectionStatus,
    | "status"
    | "left"
    | "toConfirm"
    | "hasDefaults"
    | "clientChanges"
    | "toCheck"
    | "warnings"
    | "toLink"
  >
): string {
  if ((section.toLink ?? 0) > 0) return `${section.toLink} to link`
  if (section.status === "skipped") return "Skipped"
  if (section.status === "done") {
    const warnings = section.warnings ?? 0
    if (warnings > 0) {
      return warnings === 1 ? "Confirmed · 1 warning" : `Confirmed · ${warnings} warnings`
    }
    if (section.hasDefaults) return "Confirmed"
    return "Done"
  }

  // Round BR.2 two-rule section counts: "{a} to answer · {c} to check", or "Ready to confirm".
  if (section.toCheck != null) {
    const a = Math.max(0, section.left)
    const c = Math.max(0, section.toCheck)
    if (a > 0 && c > 0) return `${a} to answer · ${c} to check`
    if (a > 0) return `${a} to answer`
    if (c > 0) return `${c} to check`
    return "Ready to confirm"
  }

  if (section.status === "not_started") return "Not started"
  // Interview: unanswered questions → "N to answer"; all questions done → "Ready to confirm".
  // Assessment form still uses toConfirm > 0 for pre-filled counts.
  if (section.status === "left") return `${section.left} to answer`
  if (section.status === "to_confirm") {
    const clientChanges = section.clientChanges ?? 0
    if (clientChanges > 0) {
      return clientChanges === 1 ? "1 client change" : `${clientChanges} client changes`
    }
    if (section.toConfirm === 0) return "Ready to confirm"
    return `${section.toConfirm} to confirm`
  }
  return "Done"
}

/**
 * Full status string for a progress chip's aria-label / title
 * (chips themselves show only the badge).
 */
export function progressChipAriaLabel(section: SectionStatus): string {
  let detail: string
  if (section.isCurrent) {
    if (section.toCheck != null) {
      const parts: string[] = ["current page"]
      if (section.left > 0) parts.push(`${section.left} to answer`)
      if (section.toCheck > 0) parts.push(`${section.toCheck} to check`)
      detail = parts.join(", ")
    } else {
      detail =
        section.left > 0
          ? `current page, ${section.left} to answer`
          : "current page"
    }
  } else if (section.status === "done") {
    const warnings = section.warnings ?? 0
    if (warnings > 0) {
      detail = warnings === 1 ? "confirmed, 1 warning" : `confirmed, ${warnings} warnings`
    } else {
      detail = section.hasDefaults ? "confirmed" : "complete"
    }
  } else if (section.toCheck != null) {
    const a = Math.max(0, section.left)
    const c = Math.max(0, section.toCheck)
    if (a > 0 && c > 0) detail = `${a} to answer, ${c} to check`
    else if (a > 0) detail = `${a} to answer`
    else if (c > 0) detail = `${c} to check`
    else detail = section.status === "not_started" ? "not started" : "ready to confirm"
  } else {
    switch (section.status) {
      case "skipped":
        detail = "skipped"
        break
      case "not_started":
        detail = "not started"
        break
      case "left":
        detail = `${section.left} to answer`
        break
      case "to_confirm": {
        const clientChanges = section.clientChanges ?? 0
        if (clientChanges > 0) {
          detail = clientChanges === 1 ? "1 client change" : `${clientChanges} client changes`
        } else {
          detail = section.toConfirm === 0 ? "ready to confirm" : `${section.toConfirm} to confirm`
        }
        break
      }
    }
  }
  return `Section ${section.letter}, ${section.title}: ${detail}`
}

/** Tailwind classes for chip / number badge colour by status. */
export function sectionProgressClass(
  section: Pick<SectionStatus, "status"> & { isCurrent?: boolean }
): string {
  if (section.isCurrent) {
    return currentProgressChipClass
  }
  if (section.status === "done") {
    return statusColours.done.chip
  }
  if (section.status === "not_started") {
    return statusColours.neutral.chip
  }
  if (section.status === "left" || section.status === "to_confirm") {
    return statusColours.attention.chip
  }
  return "border-dashed border-muted-foreground/40 bg-muted/30 text-muted-foreground"
}
