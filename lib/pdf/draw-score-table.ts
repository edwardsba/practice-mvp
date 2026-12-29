import { REGULAR } from "@/lib/pdf/pdf-fonts"
import type { ScoreTableData } from "@/lib/score-table/score-table"

const FONT_SIZE = 9
const ROW_PADDING = 4
const CELL_GAP = 8
const TEXT_COLOUR = "#111111"
const RULE_COLOUR = "#e0e0e0"

/** The page's width shared between the columns, and how tall a row of words is. */
function measure(doc: PDFKit.PDFDocument, table: ScoreTableData) {
  const left = doc.page.margins.left
  const width = doc.page.width - left - doc.page.margins.right
  const shares = table.columns.reduce((sum, column) => sum + column.share, 0)
  const widths = table.columns.map((column) => (column.share / shares) * width)
  const cellWidth = (index: number) => widths[index]! - CELL_GAP
  doc.font(REGULAR).fontSize(FONT_SIZE).fillColor(TEXT_COLOUR)
  const heightOf = (cells: readonly string[]) =>
    Math.max(
      ...cells.map((cell, index) =>
        doc.heightOfString(cell, { width: cellWidth(index) })
      )
    )
  const headings = table.columns.map((column) => column.label)
  const headingHeight = heightOf(headings) + ROW_PADDING * 2
  return { left, width, widths, cellWidth, heightOf, headings, headingHeight }
}

/** How tall the whole table is, and its headings and first row, which stay together. */
export function scoreTableHeight(doc: PDFKit.PDFDocument, table: ScoreTableData) {
  const { heightOf, headingHeight } = measure(doc, table)
  const rows = table.rows.map((row) => heightOf(row.cells) + ROW_PADDING)
  return {
    whole: rows.reduce((sum, height) => sum + height, headingHeight),
    start: headingHeight + (rows[0] ?? 0),
  }
}

/**
 * Draws a table in a PDF (DP-8), the twin of ScoreTable on screen. Only the
 * shared frame calls it. Long words wrap inside their column, and the headings
 * repeat on a new page. A table with no rows draws nothing: the frame says so.
 */
export function drawScoreTable(doc: PDFKit.PDFDocument, table: ScoreTableData) {
  if (table.rows.length === 0) return

  const { left, width, widths, cellWidth, heightOf, headings, headingHeight } = measure(doc, table)
  const bottom = doc.page.height - doc.page.margins.bottom

  function drawCells(cells: readonly string[], y: number) {
    let x = left
    cells.forEach((cell, index) => {
      doc.text(cell, x, y, { width: cellWidth(index) })
      x += widths[index]!
    })
  }

  function drawRule(y: number) {
    doc
      .moveTo(left, y)
      .lineTo(left + width, y)
      .strokeColor(RULE_COLOUR)
      .lineWidth(0.75)
      .stroke()
  }

  function drawHeadings(y: number): number {
    drawCells(headings, y)
    drawRule(y + headingHeight - ROW_PADDING)
    return y + headingHeight
  }

  let y = drawHeadings(doc.y)

  for (const row of table.rows) {
    const height = heightOf(row.cells) + ROW_PADDING
    if (y + height > bottom) {
      doc.addPage()
      y = drawHeadings(doc.page.margins.top)
    }
    drawCells(row.cells, y)
    y += height
  }

  drawRule(y)
  doc.x = left
  doc.y = y + ROW_PADDING
}
