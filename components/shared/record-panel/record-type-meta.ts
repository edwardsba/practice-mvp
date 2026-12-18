/**
 * Titles and discard wording for each record type (PN-2).
 * Kept free of server actions so the selftest can read it without a database.
 */

import { discardSectionFormCopy } from "@/lib/ui/section-form-panel"

export type RecordTypeId = "professional" | "organisation"

export type RecordTypeMeta = {
  id: RecordTypeId
  addTitle: string
  addNewLabel: string
  /** Passed to discardSectionFormCopy — matches the interview Link panel wording. */
  discardFormTitle: string
  relatedType: RecordTypeId | null
}

export const RECORD_TYPE_META: Record<RecordTypeId, RecordTypeMeta> = {
  professional: {
    id: "professional",
    addTitle: "Add professional",
    addNewLabel: "+ Add new professional",
    discardFormTitle: "professional",
    relatedType: "organisation",
  },
  organisation: {
    id: "organisation",
    addTitle: "Add organisation",
    addNewLabel: "+ Add new organisation",
    discardFormTitle: "organisation",
    relatedType: null,
  },
}

export function recordTypeIds(): RecordTypeId[] {
  return Object.keys(RECORD_TYPE_META) as RecordTypeId[]
}

export function discardCopyForRecordType(id: RecordTypeId) {
  return discardSectionFormCopy(RECORD_TYPE_META[id].discardFormTitle)
}
