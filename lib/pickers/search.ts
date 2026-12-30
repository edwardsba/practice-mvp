import { namePartsFromTypedName } from "@/lib/client-background/intake-professional-name"

/** Someone, or an organisation, that can be chosen (PN-2, FD-16). */
export type PickerType = "client" | "professional" | "organisation"

export type PickerRow = {
  id: string
  label: string
  /** What tells two of the same name apart: a role and clinic, a date of birth, an address. */
  detail: string | null
}

/** A long list stops here. Searching finds the rest. */
export const PICKER_SHOWN = 30

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()

/** Every word typed is somewhere in the name or the line under it, in any order. */
export function matchesSearch(row: Pick<PickerRow, "label" | "detail">, typed: string): boolean {
  const text = plain(`${row.label} ${row.detail ?? ""}`)
  return plain(typed)
    .split(/\s+/)
    .every((word) => text.includes(word))
}

/** A new record starts with the name that was searched for. */
export function prefillFromSearch(type: PickerType, typed: string): unknown {
  const name = typed.trim()
  if (!name) return null
  if (type === "organisation") return { organisationName: name }
  const { title, firstName, lastName } = namePartsFromTypedName(name)
  // One word is usually the first thing people type for a client, and a surname for a doctor.
  if (type === "client") return firstName ? { firstName, lastName } : { firstName: lastName, lastName: "" }
  return { title, firstName, lastName }
}
