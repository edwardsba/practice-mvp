import PDFDocument from "pdfkit"

import { formatAgreementAcceptedAt } from "@/lib/agreement/format"
import type { AgreementBlock, AgreementRun } from "@/lib/agreement/types"

const PAGE_MARGIN = 50
const CONTENT_WIDTH = 595.28 - PAGE_MARGIN * 2
const BODY_SIZE = 11
const LINE_GAP = 3
const TEXT_COLOR = "#111111"
const MUTED_COLOR = "#555555"
const DRAFT_BANNER = "Draft, for testing only"
const ACCEPT_TICK = "I have read this agreement and I accept it."

export type AgreementPdfAcceptance = {
  tickWording?: string
  acceptedName: string
  acceptedAt: Date
  acceptanceId: string
  bodySha256: string
}

export type AgreementPdfInput = {
  practiceName: string
  title: string
  versionNumber: number
  isDraft: boolean
  blocks: AgreementBlock[]
  acceptance: AgreementPdfAcceptance
}

export type AgreementPdfPageChrome = {
  pageNumber: number
  draftBanner: string | null
}

export type AgreementPdfDrawOptions = AgreementPdfInput & {
  /** Set by the generator so selftests can inspect page chrome without decompressing. */
  onPageChrome?: (page: AgreementPdfPageChrome) => void
}

function runsPlain(runs: AgreementRun[]): string {
  return runs.map((run) => run.text).join("")
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number, isDraft: boolean) {
  const top = PAGE_MARGIN + (isDraft ? 12 : 0)
  const bottom = doc.page.height - PAGE_MARGIN - 24
  if (doc.y + needed > bottom) {
    doc.addPage()
    doc.y = top
    doc.x = PAGE_MARGIN
  }
}

function drawRuns(
  doc: PDFKit.PDFDocument,
  runs: AgreementRun[],
  options?: { indent?: number; bullet?: boolean }
) {
  const indent = options?.indent ?? 0
  const x = PAGE_MARGIN + indent
  const width = CONTENT_WIDTH - indent
  doc.x = x
  if (options?.bullet) {
    doc.font("Helvetica").fontSize(BODY_SIZE).fillColor(TEXT_COLOR)
    doc.text("•  ", { continued: true, width, lineGap: LINE_GAP })
  }
  runs.forEach((run, index) => {
    const isLast = index === runs.length - 1
    doc
      .font(run.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(BODY_SIZE)
      .fillColor(TEXT_COLOR)
      .text(run.text, {
        continued: !isLast,
        width,
        lineGap: LINE_GAP,
        align: "left",
      })
  })
  doc.x = PAGE_MARGIN
}

/**
 * Draws the agreement PDF content. Exported so selftests can inspect draft
 * banners via onPageChrome without reading compressed page streams.
 */
export function drawAgreementPdf(
  doc: PDFKit.PDFDocument,
  options: AgreementPdfDrawOptions
) {
  const {
    practiceName,
    title,
    versionNumber,
    isDraft,
    blocks,
    acceptance,
    onPageChrome,
  } = options

  let pageNumber = 0
  const topY = PAGE_MARGIN + (isDraft ? 12 : 0)

  const paintChrome = () => {
    pageNumber += 1
    const draftBanner = isDraft ? DRAFT_BANNER : null
    onPageChrome?.({ pageNumber, draftBanner })

    if (draftBanner) {
      doc
        .font("Helvetica-Oblique")
        .fontSize(9)
        .fillColor(MUTED_COLOR)
        .text(draftBanner, PAGE_MARGIN, 28, {
          width: CONTENT_WIDTH,
          align: "center",
          lineBreak: false,
        })
    }
  }

  doc.on("pageAdded", () => {
    paintChrome()
    doc.x = PAGE_MARGIN
    doc.y = topY
  })

  // autoFirstPage is false so the first addPage triggers pageAdded after the listener.
  doc.addPage()

  doc
    .font("Helvetica")
    .fontSize(12)
    .fillColor(TEXT_COLOR)
    .text(practiceName, { width: CONTENT_WIDTH, lineGap: LINE_GAP })
  doc.moveDown(0.35)
  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .text(title, { width: CONTENT_WIDTH, lineGap: LINE_GAP })
  doc.moveDown(0.2)
  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(MUTED_COLOR)
    .text(`Version ${versionNumber}`, { width: CONTENT_WIDTH })
  doc.fillColor(TEXT_COLOR)
  doc.moveDown(0.8)

  for (const block of blocks) {
    if (block.type === "heading") {
      ensureSpace(doc, 28, isDraft)
      doc.moveDown(0.4)
      doc
        .font("Helvetica-Bold")
        .fontSize(13)
        .fillColor(TEXT_COLOR)
        .text(block.text, { width: CONTENT_WIDTH, lineGap: LINE_GAP })
      doc.moveDown(0.25)
      continue
    }
    if (block.type === "paragraph") {
      ensureSpace(doc, 20, isDraft)
      drawRuns(doc, block.runs)
      doc.moveDown(0.35)
      continue
    }
    for (const item of block.items) {
      ensureSpace(doc, 18, isDraft)
      drawRuns(doc, item, { indent: 12, bullet: true })
      doc.moveDown(0.15)
    }
    doc.moveDown(0.25)
  }

  const tickWording = acceptance.tickWording?.trim() || ACCEPT_TICK
  const acceptedOn = formatAgreementAcceptedAt(acceptance.acceptedAt)
  const acceptanceLines = [
    tickWording,
    `Accepted by ${acceptance.acceptedName}`,
    `Accepted on ${acceptedOn}`,
    `Acceptance id ${acceptance.acceptanceId}`,
    `Text fingerprint ${acceptance.bodySha256}`,
  ]
  const estimatedHeight = 24 + acceptanceLines.length * 16 + 20
  ensureSpace(doc, estimatedHeight, isDraft)

  doc.moveDown(0.6)
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(TEXT_COLOR)
    .text("Acceptance", { width: CONTENT_WIDTH, lineGap: LINE_GAP })
  doc.moveDown(0.3)
  for (const line of acceptanceLines) {
    doc
      .font("Helvetica")
      .fontSize(BODY_SIZE)
      .fillColor(TEXT_COLOR)
      .text(line, { width: CONTENT_WIDTH, lineGap: LINE_GAP })
  }

  const range = doc.bufferedPageRange()
  const total = range.count
  for (let i = 0; i < total; i++) {
    doc.switchToPage(range.start + i)
    // Footers sit below the content margin; zero bottom so PDFKit does not add pages.
    doc.page.margins.bottom = 0
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(MUTED_COLOR)
      .text(`Page ${i + 1} of ${total}`, PAGE_MARGIN, doc.page.height - 36, {
        width: CONTENT_WIDTH,
        align: "center",
        lineBreak: false,
      })
  }
}

export function generateAgreementPdf(input: AgreementPdfInput): Promise<{
  buffer: Buffer
  pageChrome: AgreementPdfPageChrome[]
}> {
  return new Promise((resolve, reject) => {
    const pageChrome: AgreementPdfPageChrome[] = []
    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE_MARGIN,
      bufferPages: true,
      autoFirstPage: false,
    })
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () =>
      resolve({ buffer: Buffer.concat(chunks), pageChrome })
    )
    doc.on("error", reject)

    try {
      drawAgreementPdf(doc, {
        ...input,
        onPageChrome: (page) => pageChrome.push(page),
      })
      doc.end()
    } catch (error) {
      reject(error)
    }
  })
}

export async function generateAgreementPdfBuffer(
  input: AgreementPdfInput
): Promise<Buffer> {
  const { buffer } = await generateAgreementPdf(input)
  return buffer
}

export const AGREEMENT_PDF_DRAFT_BANNER = DRAFT_BANNER
export const AGREEMENT_PDF_ACCEPT_TICK = ACCEPT_TICK

export function agreementBlocksPlainPreview(blocks: AgreementBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === "heading") return block.text
      if (block.type === "paragraph") return runsPlain(block.runs)
      return block.items.map((item) => `- ${runsPlain(item)}`).join("\n")
    })
    .join("\n")
}
