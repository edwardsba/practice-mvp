"use server"

import { requirePractitionerContext } from "@/lib/auth"
import { pickerRow, pickerRows } from "@/lib/pickers/rows"
import type { PickerRow, PickerType } from "@/lib/pickers/search"

const TYPES: readonly PickerType[] = ["client", "professional", "organisation"]
const isRecordId = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

/** Everyone who can be chosen, asked for only when the list is opened (PV-1). */
export async function listPickerRows(
  type: PickerType
): Promise<{ practiceId: string; rows: PickerRow[] }> {
  const { practiceId } = await requirePractitionerContext()
  return { practiceId, rows: TYPES.includes(type) ? await pickerRows(type, practiceId) : [] }
}

export async function findPickerRow(type: PickerType, id: string): Promise<PickerRow | null> {
  const { practiceId } = await requirePractitionerContext()
  return TYPES.includes(type) && isRecordId(id) ? pickerRow(type, id, practiceId) : null
}
