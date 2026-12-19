/**
 * Titles and discard wording for each record type (PN-2).
 * Kept free of server actions so the selftest can read it without a database.
 */

import { discardSectionFormCopy } from "@/lib/ui/section-form-panel"

export type RecordTypeId =
  | "professional"
  | "organisation"
  | "appointment"
  | "client"

export type RecordTypeMeta = {
  id: RecordTypeId
  addTitle: string
  editTitle: string
  addNewLabel: string
  /** Passed to discardSectionFormCopy — matches the interview Link panel wording. */
  discardFormTitle: string
  relatedType: RecordTypeId | null
}

export const RECORD_TYPE_META: Record<RecordTypeId, RecordTypeMeta> = {
  professional: {
    id: "professional",
    addTitle: "Add professional",
    editTitle: "Edit professional",
    addNewLabel: "+ Add new professional",
    discardFormTitle: "professional",
    relatedType: "organisation",
  },
  organisation: {
    id: "organisation",
    addTitle: "Add organisation",
    editTitle: "Edit organisation",
    addNewLabel: "+ Add new organisation",
    discardFormTitle: "organisation",
    relatedType: null,
  },
  appointment: {
    id: "appointment",
    addTitle: "Add appointment",
    editTitle: "Edit appointment",
    addNewLabel: "+ Add new appointment",
    discardFormTitle: "appointment",
    relatedType: "client",
  },
  client: {
    id: "client",
    addTitle: "Add client",
    editTitle: "Edit client",
    addNewLabel: "+ Add new client",
    discardFormTitle: "client",
    relatedType: null,
  },
}

export function recordTypeIds(): RecordTypeId[] {
  return Object.keys(RECORD_TYPE_META) as RecordTypeId[]
}

export function discardCopyForRecordType(id: RecordTypeId) {
  return discardSectionFormCopy(RECORD_TYPE_META[id].discardFormTitle)
}
