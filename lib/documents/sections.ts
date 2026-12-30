import type { ScoreTableData } from "@/lib/score-table/score-table"

/**
 * What a document says, once (DP-13). Its page and its PDF both draw these, and its
 * form takes its headings from the same words, so none can say it differently.
 */

/** Who a document is about. Every PDF opens with these, and a letter's page does too. */
export const DOCUMENT_WORDS = {
  client: "Client",
  dateOfBirth: "Date of birth",
  version: "Version",
  created: "Created",
} as const

/** The columns of a list of contacts. */
export const CONTACT_WORDS = {
  role: "Role",
  name: "Name",
  phone: "Phone",
  email: "Email",
} as const

export type DocumentListItem = string | { text: string; under: string[] }

export type DocumentBlock =
  /** A label and its value. `href` makes it a link on the page. */
  | { kind: "detail"; label: string; value: string | null | undefined; empty?: string; href?: string }
  /** Words that can run to paragraphs. */
  | { kind: "text"; label?: string; value: string | null | undefined }
  | { kind: "list"; label?: string; items: readonly DocumentListItem[]; empty?: string }
  /** Two short lists that belong together. */
  | { kind: "pair"; lists: readonly { title: string; items: string[] }[] }
  | {
      kind: "contacts"
      contacts: readonly DocumentContact[]
      empty: string
    }
  | { kind: "table"; table: ScoreTableData }

export type DocumentContact = {
  contactId: string
  role: string | null
  name: string
  phone: string | null
  email: string | null
}

export type DocumentSection = { title: string; blocks: DocumentBlock[] }

/** Ticked choices as their words, then anything added by hand. */
export function chosenWords(
  options: readonly { key: string; label: string }[],
  section: { selected: string[]; other: string[] } | null | undefined
): string[] {
  if (!section) return []
  return [
    ...section.selected.map((key) => options.find((option) => option.key === key)?.label ?? key),
    ...section.other,
  ]
}
