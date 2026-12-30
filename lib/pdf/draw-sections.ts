import { CONTACT_WORDS, type DocumentBlock, type DocumentSection } from "@/lib/documents/sections"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { Pdf } from "@/lib/pdf/pdf-document"
import { scoreTableText } from "@/lib/score-table/score-table"

/** Draws a document's sections in its PDF (DP-13), the twin of DocumentSections on screen. */
export function drawSections(pdf: Pdf, sections: readonly DocumentSection[]) {
  for (const section of sections) {
    pdf.heading(section.title)
    for (const block of section.blocks) drawBlock(pdf, block)
  }
}

function drawBlock(pdf: Pdf, block: DocumentBlock) {
  switch (block.kind) {
    case "detail":
      return pdf.detail(block.label, block.value?.trim() || block.empty)
    case "text":
      if (block.label) pdf.subheading(block.label)
      return pdf.text(block.value?.trim())
    case "list":
      if (block.label) pdf.subheading(block.label)
      return pdf.list([...block.items], block.empty)
    case "pair": {
      const [left, right] = block.lists
      return pdf.sideBySide(left!, right!)
    }
    case "contacts":
      return pdf.table({
        title: null,
        columns: [
          { label: CONTACT_WORDS.role, share: 18 },
          { label: CONTACT_WORDS.name, share: 24 },
          { label: CONTACT_WORDS.phone, share: 24 },
          { label: CONTACT_WORDS.email, share: 34 },
        ],
        rows: block.contacts.map((contact, index) => ({
          key: String(index),
          cells: [
            scoreTableText(contact.role),
            contact.name,
            scoreTableText(contact.phone && formatAustralianPhone(contact.phone)),
            scoreTableText(contact.email),
          ],
        })),
        empty: block.empty,
      })
    case "table":
      return pdf.table(block.table)
  }
}
