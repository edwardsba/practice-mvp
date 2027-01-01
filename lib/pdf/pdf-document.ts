import { inflateSync } from "node:zlib"

import PDFDocument from "pdfkit"

import { formatDate } from "@/lib/dates/format"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import { logError } from "@/lib/log-error"
import { drawScoreTable, scoreTableHeight } from "@/lib/pdf/draw-score-table"
import { BOLD, ITALIC, registerFonts, REGULAR } from "@/lib/pdf/pdf-fonts"
import type { ScoreTableData } from "@/lib/score-table/score-table"
import { NONE_RECORDED, NOT_RECORDED } from "@/lib/ui/empty-words"
import { InternalError } from "@/lib/ui/user-message"
import { titleWords, type Title } from "@/lib/ui/title-words"

/**
 * The one frame every PDF is drawn in (DP-9): page, title, headings, text,
 * lists, tables, signature and footer. A document gives it words and never a
 * look, so no document can drift from the others.
 */

const SIDE = 50
const TOP = 50
const BOTTOM = 66
const WIDTH = 595.28 - SIDE * 2

const INK = "#111111"
const MUTED = "#555555"
const RULE = "#cccccc"
const WARNING = "#dc2626"
const NOTICE = { fill: "#fffbeb", border: "#fcd34d", ink: "#451a03", padding: 8 }

const TEXT_SIZE = 10
const SMALL_SIZE = 8
const LINE_GAP = 3
const BLOCK_GAP = 4
const DETAIL_LABEL = 116
const BULLET = 12
const NUMBER = 30
const COLUMN_GAP = 20

const DRAFT_BANNER = "Draft, not finalised"

type Style = { font: string; size: number; colour: string }
const TEXT: Style = { font: REGULAR, size: TEXT_SIZE, colour: INK }
const MUTED_TEXT: Style = { font: REGULAR, size: TEXT_SIZE, colour: MUTED }
const EMPTY: Style = { font: ITALIC, size: TEXT_SIZE, colour: MUTED }
const STRONG: Style = { font: BOLD, size: TEXT_SIZE, colour: INK }
const TITLE: Style = { font: BOLD, size: 13, colour: INK }
const SMALL: Style = { font: REGULAR, size: SMALL_SIZE, colour: MUTED }

/** Headings are told apart by weight and colour, not by size. */
const HEADINGS = {
  heading: { style: { font: BOLD, size: 10, colour: INK }, above: 9, below: 2 },
  subheading: { style: MUTED_TEXT, above: 3, below: 2 },
  leadIn: { style: TEXT, above: 0, below: BLOCK_GAP },
} as const

export type PdfRun = { text: string; bold?: boolean }
export type PdfWords = string | PdfRun[]
export type PdfDetail = { label: string; value: string | null | undefined }
export type PdfListItem = PdfWords | { text: string; under: string[] }

export type PdfAbout = {
  /** The document's title: at the top, and in every footer. */
  title: Title
  clientName: string
  /** Left out when this document doesn't give it; null when it isn't recorded. */
  dateOfBirth?: string | null
  /** Facts about the document, under the client. */
  details?: PdfDetail[]
  /** Said at the top of every page, such as "Draft, for testing only". */
  banner?: string | null
  /** A draft that isn't finalised says so on every page (DP-11). */
  draft?: boolean
  top:
    | { kind: "record"; practiceName: string }
    | { kind: "letter"; practice: string[]; recipient: string[]; date: string | null }
}

type Waiting = {
  kind: keyof typeof HEADINGS
  text: string
  number?: string
}

/**
 * Words as a PDF can print them. A form sends Windows line breaks, and pasted
 * text can hold tabs, invisible marks and accents kept apart from their letters;
 * each would print as a wrong character.
 */
function clean(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?|[\u000b\u000c\u0085\u2028\u2029]/g, "\n")
    .replace(/[\t\u2000-\u200a\u202f\u205f\u3000]/g, " ")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g, "")
}

const runsOf = (words: PdfWords): PdfRun[] => (typeof words === "string" ? [{ text: words }] : words)
const plain = (words: PdfWords): string => runsOf(words).map((run) => run.text).join("")

class PdfWriter {
  readonly #doc: PDFKit.PDFDocument
  /** Headings wait for what comes under them, so none is left alone at the foot of a page. */
  #waiting: Waiting[] = []

  readonly #printable: (text: string) => string

  private constructor(doc: PDFKit.PDFDocument) {
    this.#doc = doc
    this.#printable = registerFonts(doc)
  }

  /** Draws a document in the frame. The top and foot are the frame's, not the document's. */
  static make(about: PdfAbout, write: (pdf: PdfWriter) => void): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: TOP, bottom: BOTTOM, left: SIDE, right: SIDE },
        bufferPages: true,
        info: { Title: clean(titleWords(about.title)) },
      })
      const chunks: Buffer[] = []
      doc.on("data", (chunk: Buffer) => chunks.push(chunk))
      doc.on("end", () => resolve(Buffer.concat(chunks)))
      doc.on("error", reject)
      const writer = new PdfWriter(doc)
      writer.#open(about)
      write(writer)
      writer.#close(about)
      doc.end()
    })
  }

  heading(title: Title) {
    this.#waiting.push({ kind: "heading", text: titleWords(title) })
  }

  subheading(text: string) {
    this.#waiting.push({ kind: "subheading", text })
  }

  /** A sentence that opens what follows, and stays on its page. */
  leadIn(text: string) {
    this.#waiting.push({ kind: "leadIn", text })
  }

  /** A numbered heading in a letter. */
  numberedHeading(number: string, title: Title) {
    this.#waiting.push({ kind: "heading", text: titleWords(title), number })
  }

  /** A paragraph. One with nothing in it says so. */
  text(words: PdfWords | null | undefined) {
    if (!words || !plain(words).trim()) this.#paragraph(NOT_RECORDED, EMPTY)
    else this.#paragraph(words, TEXT)
  }

  /** A line that says there is nothing here, in the document's own words. */
  nothing(text: string) {
    this.#paragraph(text, EMPTY)
  }

  /** A line the reader mustn't miss. */
  warning(text: string) {
    this.#paragraph(text, { ...TEXT, colour: WARNING })
  }

  /** Space where a letter has an empty line. */
  emptyLine() {
    if (this.#waiting.length === 0) this.#doc.y += BLOCK_GAP
  }

  detail(label: string, value: string | null | undefined) {
    this.#start(this.#detailHeight({ label, value }))
    this.#drawDetail({ label, value })
    this.#doc.y += BLOCK_GAP
  }

  list(items: PdfListItem[], empty: string = NONE_RECORDED) {
    if (items.length === 0) {
      this.nothing(empty)
      return
    }
    for (const item of items) {
      this.#start(this.#itemHeight(item, WIDTH))
      this.#drawItem(item, SIDE, WIDTH)
    }
    this.#doc.y += BLOCK_GAP
  }

  /** One numbered line of a letter. */
  numbered(number: string, words: PdfWords) {
    const indent = this.#numberWidth(number, TEXT)
    this.#start(this.#height(plain(words), TEXT, WIDTH - indent))
    this.#beside(number, STRONG, indent, () => this.#write(words, TEXT, SIDE + indent, WIDTH - indent))
    this.#doc.y += BLOCK_GAP
  }

  /** Two short lists side by side, or one under the other when a page can't hold them. */
  sideBySide(
    left: { title: string; items: string[] },
    right: { title: string; items: string[] }
  ) {
    const width = (WIDTH - COLUMN_GAP) / 2
    const heightOf = (column: { title: string; items: string[] }) =>
      this.#height(titleWords(column.title), MUTED_TEXT, width) +
      HEADINGS.subheading.below +
      (column.items.length === 0
        ? this.#height(NONE_RECORDED, EMPTY, width)
        : column.items.reduce((sum, item) => sum + this.#itemHeight(item, width), 0))
    const tallest = Math.max(heightOf(left), heightOf(right))

    if (this.#waitingHeight() + tallest > this.#pageHeight()) {
      for (const column of [left, right]) {
        this.subheading(titleWords(column.title))
        this.list(column.items)
      }
      return
    }

    this.#start(tallest)
    const y = this.#doc.y
    for (const [index, column] of [left, right].entries()) {
      const x = SIDE + index * (width + COLUMN_GAP)
      this.#doc.y = y
      this.#write(titleWords(column.title), MUTED_TEXT, x, width)
      this.#doc.y += HEADINGS.subheading.below
      if (column.items.length === 0) this.#write(NONE_RECORDED, EMPTY, x, width)
      for (const item of column.items) this.#drawItem(item, x, width)
    }
    this.#doc.y = y + tallest + BLOCK_GAP
  }

  /** A table, or its own words when there is nothing in it (DP-8). */
  table(table: ScoreTableData) {
    if (table.title) this.subheading(titleWords(table.title))
    if (table.rows.length === 0) {
      this.nothing(table.empty)
      return
    }
    const cleaned = {
      ...table,
      columns: table.columns.map((column) => ({ ...column, label: this.#clean(column.label) })),
      rows: table.rows.map((row) => ({ ...row, cells: row.cells.map((cell) => this.#clean(cell)) })),
    }
    // A short table stays whole. A long one starts with its headings and first row.
    const { whole, start } = scoreTableHeight(this.#doc, cleaned)
    this.#start(whole <= this.#pageHeight() / 3 ? whole : start)
    drawScoreTable(this.#doc, cleaned)
    this.#doc.y += BLOCK_GAP
  }

  /** A yellow box. A long one carries on in a new box on the next page. */
  notice(text: string) {
    const { fill, border, ink, padding } = NOTICE
    const style = { ...TEXT, colour: ink }
    const inner = WIDTH - padding * 2
    let left = this.#clean(text).trim()
    while (left) {
      this.#start(this.#height("Ag\nAg", style, inner) + padding * 2)
      const room = this.#bottom() - this.#doc.y - padding * 2
      // A word longer than a line may be cut anywhere, as it would be when it wraps.
      const words = left.match(/\S{1,60}\s*/g) ?? []
      let fit = words.length
      let low = 1
      let high = words.length
      if (this.#height(left, style, inner) > room) {
        while (low <= high) {
          const middle = Math.floor((low + high) / 2)
          if (this.#height(words.slice(0, middle).join(""), style, inner) <= room) low = middle + 1
          else high = middle - 1
        }
        fit = Math.max(1, high)
      }
      const part = words.slice(0, fit).join("").trim()
      const height = this.#height(part, style, inner) + padding * 2
      const y = this.#doc.y
      this.#doc.lineWidth(1).rect(SIDE, y, WIDTH, height).fillAndStroke(fill, border)
      this.#doc.y = y + padding
      this.#write(part, style, SIDE + padding, inner)
      this.#doc.y = y + height + BLOCK_GAP
      left = words.slice(fit).join("").trim()
    }
  }

  /** The practitioner's saved signature, or a line to sign on, over their name. */
  signature(options: { lines: string[]; image?: string | null; label?: string }) {
    const { lines, label } = options
    const image = signatureImage(options.image)
    const signHeight = 48
    const names = lines.map((line) => line.trim()).filter(Boolean)
    const height =
      BLOCK_GAP * 4 +
      (label ? this.#height(label, MUTED_TEXT, WIDTH) : 0) +
      signHeight +
      BLOCK_GAP +
      names.reduce((sum, line) => sum + this.#height(line, STRONG, WIDTH), 0)
    this.#start(height)
    this.#doc.y += BLOCK_GAP * 4
    if (label) this.#write(label, MUTED_TEXT, SIDE, WIDTH)

    const y = this.#doc.y
    if (!image || !this.#drawImage(image, y, signHeight)) {
      this.#rule(y + signHeight - 6, 220)
    }
    this.#doc.y = y + signHeight + BLOCK_GAP
    if (names.length === 0) this.#write(NOT_RECORDED, EMPTY, SIDE, WIDTH)
    names.forEach((line, index) =>
      this.#write(line, index === 0 ? STRONG : MUTED_TEXT, SIDE, WIDTH)
    )
    this.#doc.y += BLOCK_GAP
  }

  /** The top of the first page. */
  #open(about: PdfAbout) {
    if (about.top.kind === "record") {
      this.#write(about.top.practiceName, MUTED_TEXT, SIDE, WIDTH)
    } else {
      const { practice, recipient, date } = about.top
      const column = WIDTH / 2 - COLUMN_GAP / 2
      const y = this.#doc.y
      const draw = (lines: string[], x: number, align: "left" | "right") => {
        this.#doc.y = y
        lines.forEach((line, index) =>
          this.#write(line, index === 0 ? STRONG : MUTED_TEXT, x, column, align)
        )
        return this.#doc.y
      }
      const recipientEnd = draw(recipient, SIDE, "left")
      const practiceEnd = draw(practice, SIDE + WIDTH - column, "right")
      this.#doc.y = Math.max(recipientEnd, practiceEnd) + BLOCK_GAP * 2
      this.#write(date ?? NOT_RECORDED, date ? MUTED_TEXT : EMPTY, SIDE, WIDTH)
      this.#doc.y += BLOCK_GAP
    }

    this.#write(titleWords(about.title), TITLE, SIDE, WIDTH)
    this.#doc.y += BLOCK_GAP
    this.#drawDetail({ label: DOCUMENT_WORDS.client, value: about.clientName })
    if (about.dateOfBirth !== undefined) {
      this.#drawDetail({ label: DOCUMENT_WORDS.dateOfBirth, value: formatDate(about.dateOfBirth) })
    }
    for (const detail of about.details ?? []) this.#drawDetail(detail)
    this.#doc.y += BLOCK_GAP
    this.#rule(this.#doc.y, WIDTH)
    this.#doc.y += BLOCK_GAP * 2
  }

  /** The foot of every page, once the number of pages is known. */
  #close(about: PdfAbout) {
    if (this.#waiting.length > 0) this.#start(0)
    const doc = this.#doc
    const { start, count } = doc.bufferedPageRange()
    for (let index = 0; index < count; index += 1) {
      doc.switchToPage(start + index)
      // The foot sits in the margin; with one set, PDFKit would start a page.
      doc.page.margins.bottom = 0
      const y = doc.page.height - 44
      this.#rule(y - 7, WIDTH)
      const page = `Page ${index + 1} of ${count}`
      const pageWidth = 80
      this.#use(SMALL)
      doc.text(this.#footWords(about, WIDTH - pageWidth), SIDE, y, { lineBreak: false })
      this.#use(SMALL)
      doc.text(page, SIDE + WIDTH - pageWidth, y, { width: pageWidth, align: "right", lineBreak: false })
      const banner = about.draft ? DRAFT_BANNER : about.banner
      if (banner) {
        this.#use({ ...SMALL, font: ITALIC })
        doc.text(this.#clean(banner), SIDE, 28, { width: WIDTH, align: "center", lineBreak: false })
      }
    }
  }

  // ---- how it's drawn; private, so no document can reach it ----

  /** Words as they will print. Everything is measured and drawn through this. */
  #clean(text: string): string {
    return this.#printable(clean(text))
  }

  #use(style: Style) {
    this.#doc.font(style.font).fontSize(style.size).fillColor(style.colour)
  }

  #bottom() {
    return this.#doc.page.height - BOTTOM
  }

  #pageHeight() {
    return this.#bottom() - TOP
  }

  #height(text: string, style: Style, width: number): number {
    this.#use(style)
    return this.#doc.heightOfString(this.#clean(text) || " ", { width, lineGap: LINE_GAP })
  }

  #write(words: PdfWords, style: Style, x: number, width: number, align: "left" | "right" = "left") {
    const doc = this.#doc
    const runs = runsOf(words)
      .map((run) => ({ ...run, text: this.#clean(run.text) }))
      .filter((run) => run.text)
    doc.x = x
    runs.forEach((run, index) => {
      this.#use(run.bold ? { ...style, font: BOLD } : style)
      doc.text(run.text, { width, align, lineGap: LINE_GAP, continued: index < runs.length - 1 })
    })
    doc.x = SIDE
  }

  #rule(y: number, width: number) {
    this.#doc.moveTo(SIDE, y).lineTo(SIDE + width, y).strokeColor(RULE).lineWidth(0.75).stroke()
  }

  #numberWidth(number: string, style: Style): number {
    this.#use({ ...style, font: BOLD })
    return Math.max(NUMBER, this.#doc.widthOfString(number) + 6)
  }

  /** A mark or number in the margin, beside words that may run onto more lines or pages. */
  #beside(mark: string, style: Style, width: number, write: () => void, x = SIDE) {
    const doc = this.#doc
    const y = doc.y
    this.#use(style)
    doc.text(mark, x, y, { width, lineBreak: false })
    doc.y = y
    write()
    // With no words beside it, the mark still takes its own line.
    if (doc.y === y) doc.y = y + this.#height(mark, style, width)
  }

  #waitingHeight(): number {
    return this.#waiting.reduce((sum, { kind, text, number }) => {
      const { style, above, below } = HEADINGS[kind]
      const indent = number ? this.#numberWidth(number, style) : 0
      return sum + above + this.#height(text, style, WIDTH - indent) + below
    }, 0)
  }

  /**
   * Makes room for what comes next, then draws the headings that were waiting.
   * What fits on one page is never split; anything longer starts where there is
   * room for two lines of it.
   */
  #start(height: number) {
    const doc = this.#doc
    const headings = this.#waitingHeight()
    const twoLines = this.#height("Ag\nAg", TEXT, WIDTH)
    const needed = headings + (height + headings > this.#pageHeight() ? Math.min(height, twoLines) : height)
    const atTop = doc.y <= TOP + 1
    if (doc.y + needed > this.#bottom() && !atTop) {
      doc.addPage()
      doc.y = TOP
    }
    for (const { kind, text, number } of this.#waiting) {
      const { style, above, below } = HEADINGS[kind]
      if (doc.y > TOP + 1) doc.y += above
      const indent = number ? this.#numberWidth(number, style) : 0
      const write = () => this.#write(text, style, SIDE + indent, WIDTH - indent)
      if (number) this.#beside(number, style, indent, write)
      else write()
      doc.y += below
    }
    this.#waiting = []
  }

  #paragraph(words: PdfWords, style: Style) {
    // A paragraph may run over a page, but not one line of it alone.
    const height = this.#height(plain(words), style, WIDTH)
    this.#start(Math.min(height, this.#height("Ag\nAg", style, WIDTH)))
    this.#write(words, style, SIDE, WIDTH)
    this.#doc.y += BLOCK_GAP
  }

  #detailHeight({ label, value }: PdfDetail): number {
    return Math.max(
      this.#height(label, MUTED_TEXT, DETAIL_LABEL - 8),
      this.#height(value?.trim() || NOT_RECORDED, TEXT, WIDTH - DETAIL_LABEL)
    )
  }

  #drawDetail(detail: PdfDetail) {
    const doc = this.#doc
    const y = doc.y
    const end = y + this.#detailHeight(detail)
    const value = detail.value?.trim()
    const long = end > this.#bottom()
    this.#write(detail.label, MUTED_TEXT, SIDE, DETAIL_LABEL - 8)
    doc.y = y
    this.#write(value || NOT_RECORDED, value ? TEXT : EMPTY, SIDE + DETAIL_LABEL, WIDTH - DETAIL_LABEL)
    if (!long) doc.y = end
  }

  #itemHeight(item: PdfListItem, width: number): number {
    if (typeof item === "object" && !Array.isArray(item)) {
      return item.under.reduce(
        (sum, line) => sum + this.#height(line, MUTED_TEXT, width - BULLET * 2),
        this.#height(item.text, TEXT, width - BULLET)
      )
    }
    return this.#height(plain(item), TEXT, width - BULLET)
  }

  #drawItem(item: PdfListItem, x: number, width: number) {
    const nested = typeof item === "object" && !Array.isArray(item)
    const words = nested ? item.text : item
    this.#beside("•", TEXT, BULLET, () => this.#write(words, TEXT, x + BULLET, width - BULLET), x)
    if (!nested) return
    for (const line of item.under) {
      this.#beside(
        "–",
        MUTED_TEXT,
        BULLET,
        () => this.#write(line, MUTED_TEXT, x + BULLET * 2, width - BULLET * 2),
        x + BULLET
      )
    }
  }

  #drawImage(image: Buffer, y: number, height: number): boolean {
    try {
      this.#doc.image(image, SIDE, y, { fit: [WIDTH, height] })
      return true
    } catch (error) {
      logError("A signature picture couldn't be drawn in a PDF", error)
      return false
    }
  }

  /** The title is cut short before the client's name, which is what a loose page needs. */
  #footWords({ title, clientName }: PdfAbout, width: number): string {
    this.#use(SMALL)
    const client = this.#cut(this.#clean(clientName), width - 60)
    const rest = ` · ${client}`
    return `${this.#cut(this.#clean(titleWords(title)), width - this.#doc.widthOfString(rest))}${rest}`
  }

  #cut(text: string, width: number): string {
    const doc = this.#doc
    if (doc.widthOfString(text) <= width) return text
    let end = text.length
    while (end > 1 && doc.widthOfString(`${text.slice(0, end)}…`) > width) end -= 1
    return `${text.slice(0, end).trimEnd()}…`
  }
}

/** What a document is given: ways to say things, and none to draw. */
export type Pdf = PdfWriter

/** The saved signature, if it's a whole picture a PDF can draw. */
function signatureImage(dataUrl: string | null | undefined): Buffer | null {
  if (!dataUrl) return null
  const image = Buffer.from(dataUrl.replace(/^data:image\/[\w+.-]+;base64,/, ""), "base64")
  if (isDrawablePng(image) || isWholeJpeg(image)) return image
  logError("A signature picture couldn't be drawn in a PDF", new InternalError("Not a whole PNG or JPEG of a kind PDFs hold"))
  return null
}

const isWholeJpeg = (image: Buffer) =>
  image.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) &&
  image.lastIndexOf(Buffer.from([0xff, 0xd9])) > 0

/**
 * PDFKit reads a PNG late, where a damaged one would stop the PDF from ever
 * finishing. It also draws a few whole ones wrongly: interlaced, 16-bit grey,
 * and small palettes with see-through colours.
 */
function isDrawablePng(image: Buffer): boolean {
  if (!image.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return false
  const data: Buffer[] = []
  const [depth, colours, interlaced] = [image[24], image[25], image[28]]
  if (interlaced || (depth === 16 && colours === 0)) return false
  let at = 8
  while (at + 12 <= image.length) {
    const length = image.readUInt32BE(at)
    const kind = image.toString("latin1", at + 4, at + 8)
    if (kind === "tRNS" && colours === 3 && depth !== 8) return false
    if (kind === "IDAT") data.push(image.subarray(at + 8, at + 8 + length))
    if (kind === "IEND") {
      try {
        return inflateSync(Buffer.concat(data)).length > 0
      } catch {
        return false
      }
    }
    at += 12 + length
  }
  return false
}

/** Draws a document in the shared frame and gives back the finished PDF. */
export function makePdf(about: PdfAbout, write: (pdf: Pdf) => void): Promise<Buffer> {
  return PdfWriter.make(about, write)
}
