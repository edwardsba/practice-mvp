import { discardChangesCopy } from "@/components/ui/confirm-dialog"
import { statusColours } from "@/lib/ui/status-colours"

/** How long a section stays softly highlighted after Save in a section form (FM-13). */
export const SECTION_SAVE_HIGHLIGHT_MS = 1500

/** Close reason for a section form panel. Only "save" triggers the post-save highlight. */
export type SectionFormCloseReason = "save" | "cancel" | "discard"

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a == null || b == null) return false
  if (typeof a !== typeof b) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }
  if (typeof a === "object" && typeof b === "object") {
    const aObj = a as Record<string, unknown>
    const bObj = b as Record<string, unknown>
    const aKeys = Object.keys(aObj).filter((key) => aObj[key] !== undefined)
    const bKeys = Object.keys(bObj).filter((key) => bObj[key] !== undefined)
    if (aKeys.length !== bKeys.length) return false
    for (const key of aKeys) {
      if (!Object.prototype.hasOwnProperty.call(bObj, key)) return false
      if (!deepEqual(aObj[key], bObj[key])) return false
    }
    return true
  }
  return false
}

/** True when any draft field differs from the saved snapshot (FM-8, FM-13). */
export function isSectionFormDirty<T>(saved: T, draft: T): boolean {
  return !deepEqual(saved, draft)
}

/** Standard "Discard changes?" copy for section forms (FM-13, PN-5). */
export function discardSectionFormCopy(formTitle: string): {
  title: string
  description: string
  cancelLabel: string
  confirmLabel: string
} {
  const name = formTitle.trim() || "this form"
  const copy = discardChangesCopy()
  return {
    title: copy.title,
    description: `Your changes to ${name} won't be saved.`,
    cancelLabel: copy.cancelLabel,
    confirmLabel: copy.confirmLabel,
  }
}

/**
 * Decide which element receives focus when a section form closes (FM-13):
 * an explicit opener ref wins; otherwise the element that had focus at open;
 * otherwise an optional section fallback.
 */
export function resolveReturnFocusTarget<T>(input: {
  explicitTarget: T | null | undefined
  activeAtOpen: T | null | undefined
  fallbackTarget?: T | null | undefined
}): T | null {
  return input.explicitTarget ?? input.activeAtOpen ?? input.fallbackTarget ?? null
}

/**
 * Decide which section/row receives the brief highlight when a section form closes (FM-13).
 * Only Save highlights; Back / Cancel / Discard returns null.
 */
export function resolveSaveHighlightTarget<T>(input: {
  closeReason: SectionFormCloseReason
  sectionTarget: T | null | undefined
  openerTarget?: T | null | undefined
}): T | null {
  if (input.closeReason !== "save") return null
  return input.sectionTarget ?? input.openerTarget ?? null
}

/** Soft highlight token for a section that was just saved (CL-1, FM-13). */
export function sectionSaveHighlightClass(active: boolean): string {
  return active ? statusColours.attention.soft : ""
}
