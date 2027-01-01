import type { Pdf } from "@/lib/pdf/pdf-document"
import type { LetterBodyDoc, LetterBodyNode } from "@/lib/reports/letter-body-types"
import { asTyped } from "@/lib/ui/title-words"

function nodeText(node: LetterBodyNode): string {
  if (node.text) return node.text
  if (!node.content) return ""
  return node.content.map(nodeText).join("")
}

const itemsOf = (node: LetterBodyNode) =>
  (node.content ?? []).filter((child) => child.type === "listItem").map(nodeText)

/** True when only paragraphs stand between here and this heading's numbered list. */
function leadsToNumberedList(nodes: LetterBodyNode[], from: number): boolean {
  const next = nodes.slice(from).find((node) => node.type !== "paragraph")
  return next?.type === "orderedList" && itemsOf(next).some(Boolean)
}

/** Writes a letter's body: its headings, paragraphs and lists, numbered as on screen. */
export function renderLetterBodyPdf(pdf: Pdf, letterBody: LetterBodyDoc) {
  const nodes = letterBody.content
  let section = 0
  let item = 0
  let underNumberedHeading = false

  nodes.forEach((node, index) => {
    if (node.type === "heading") {
      underNumberedHeading = Boolean(node.attrs?.numbered)
      if (underNumberedHeading) {
        section += 1
        item = 0
        pdf.numberedHeading(`${section}.`, asTyped(nodeText(node)))
      } else {
        pdf.heading(asTyped(nodeText(node)))
      }
      return
    }

    if (node.type === "paragraph") {
      const text = nodeText(node)
      // A numbered heading stays with the first line of its first item.
      if (!text.trim()) pdf.emptyLine()
      else if (underNumberedHeading && leadsToNumberedList(nodes, index)) pdf.leadIn(text)
      else pdf.text(text)
      return
    }

    underNumberedHeading = false
    if (node.type === "bulletList") {
      const items = itemsOf(node).filter(Boolean)
      if (items.length > 0) pdf.list(items)
      return
    }

    if (node.type === "orderedList") {
      for (const text of itemsOf(node)) {
        item += 1
        if (text) pdf.numbered(section > 0 ? `${section}.${item}.` : `${item}.`, text)
      }
    }
  })
}
