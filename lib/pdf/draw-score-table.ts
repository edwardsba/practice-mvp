import type { ScoreTableData } from "@/lib/score-table/score-table"

const FONT_SIZE = 10
const ROW_PADDING = 5
const CELL_GAP = 8
const TEXT_COLOUR = "#111111"
const RULE_COLOUR = "#e0e0e0"

/**
 * Draws one score table in a PDF (DP-8), the twin of ScoreTable on screen.
 * Long words wrap inside their column, and the headings repeat on a new page.
 * A table with no rows draws nothing: the document says so in its own words.
 */
export function drawScoreTable(doc: PDFKit.PDFDocument, table: ScoreTableData) {
  if (table.rows.length === 0) return

  const left = doc.page.margins.left
  const width = doc.page.width - left - doc.page.margins.right
  const bottom = doc.page.height - doc.page.margins.bottom
  const shares = table.columns.reduce((sum, column) => sum + column.share, 0)
  const widths = table.columns.map((column) => (column.share / shares) * width)
  const headings = table.columns.map((column) => column.label)

  doc.font("Helvetica").fontSize(FONT_SIZE).fillColor(TEXT_COLOUR)

  const cellWidth = (index: number) => widths[index]! - CELL_GAP
  const heightOf = (cells: readonly string[]) =>
    Math.max(
      ...cells.map((cell, index) =>
        doc.heightOfString(cell, { width: cellWidth(index) })
      )
    )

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

  const headingHeight = heightOf(headings) + ROW_PADDING * 2

  function drawHeadings(y: number): number {
    drawCells(headings, y)
    drawRule(y + headingHeight - ROW_PADDING)
    return y + headingHeight
  }

  let y = doc.y
  if (y + headingHeight + heightOf(table.rows[0]!.cells) + ROW_PADDING > bottom) {
    doc.addPage()
    y = doc.page.margins.top
  }
  y = drawHeadings(y)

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
