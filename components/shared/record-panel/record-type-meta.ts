/**
 * Titles for each record type (PN-2).
 * Kept free of server actions so the selftest can read it without a database.
 */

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
}

export const RECORD_TYPE_META: Record<RecordTypeId, RecordTypeMeta> = {
  professional: {
    id: "professional",
    addTitle: "Add professional",
    editTitle: "Edit professional",
    addNewLabel: "+ Add professional",
  },
  organisation: {
    id: "organisation",
    addTitle: "Add organisation",
    editTitle: "Edit organisation",
    addNewLabel: "+ Add organisation",
  },
  appointment: {
    id: "appointment",
    addTitle: "Add appointment",
    editTitle: "Edit appointment",
    addNewLabel: "+ Add appointment",
  },
  client: {
    id: "client",
    addTitle: "Add client",
    editTitle: "Edit client",
    addNewLabel: "+ Add client",
  },
}

export function recordTypeIds(): RecordTypeId[] {
  return Object.keys(RECORD_TYPE_META) as RecordTypeId[]
}
