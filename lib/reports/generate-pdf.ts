import PDFDocument from "pdfkit"

import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { drawScoreTable } from "@/lib/pdf/draw-score-table"
import { reportScoreTables } from "@/lib/score-table/report-score-tables"
import type { ScoreTableData } from "@/lib/score-table/score-table"
import { resolveTemplateKey } from "@/lib/reports/templates"
import { renderLetterBodyPdf } from "@/lib/reports/render-letter-body-pdf"
import { isLetterBodyDoc } from "@/lib/reports/letter-body-types"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"

const PAGE_MARGIN = 50
const PAGE_WIDTH = 595.28
const CONTENT_WIDTH = PAGE_WIDTH - PAGE_MARGIN * 2
const BASE_FONT_SIZE = 10
const LINE_GAP = 4
const TEXT_COLOR = "#111111"
const MUTED_COLOR = "#555555"
const SECTION_GAP = 12

function sectionHeading(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.75)
  doc
    .font("Helvetica-Bold")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP })
  doc.moveDown(0.4)
}

function groupHeading(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.6)
  doc
    .font("Helvetica-Bold")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP })
  doc.moveDown(0.25)
}

function instrumentHeading(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.4)
  doc
    .font("Helvetica-Oblique")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP })
  doc.moveDown(0.2)
}

function bodyText(
  doc: PDFKit.PDFDocument,
  text: string,
  options: PDFKit.Mixins.TextOptions = {}
) {
  doc
    .font("Helvetica")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP, ...options })
}

function mutedText(doc: PDFKit.PDFDocument, text: string) {
  doc
    .font("Helvetica")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(MUTED_COLOR)
    .text(text, { lineGap: LINE_GAP })
}

function drawLetterHeader(doc: PDFKit.PDFDocument, snapshot: ReportSnapshot) {
  const practiceLines = [
    snapshot.practice.practiceName,
    ...(snapshot.practice.practiceAddress
      ? snapshot.practice.practiceAddress
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean)
      : []),
  ]

  const hasRecipient = snapshot.recipient && snapshot.recipient.type !== "none"
  const recipientLines: string[] = []
  if (hasRecipient && snapshot.recipient) {
    const recipientName =
      [
        snapshot.recipient.title,
        snapshot.recipient.firstName,
        snapshot.recipient.lastName,
      ]
        .filter(Boolean)
        .join(" ") || snapshot.recipient.name
    if (recipientName) recipientLines.push(recipientName)
    if (snapshot.recipient.organisationName) {
      recipientLines.push(snapshot.recipient.organisationName)
    }
    if (snapshot.recipient.streetAddress) {
      recipientLines.push(
        ...snapshot.recipient.streetAddress
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean)
      )
    }
    if (
      snapshot.recipient.postalAddress &&
      snapshot.recipient.postalAddress !== snapshot.recipient.streetAddress
    ) {
      recipientLines.push(
        ...snapshot.recipient.postalAddress
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean)
      )
    }
  }

  const addrStartY = PAGE_MARGIN
  const rightColX = PAGE_MARGIN + CONTENT_WIDTH - 180

  doc.font("Helvetica-Bold").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
  doc.text(practiceLines[0], rightColX, addrStartY, {
    width: 180,
    align: "right",
  })
  doc.font("Helvetica").fillColor(MUTED_COLOR)
  for (const line of practiceLines.slice(1)) {
    doc.text(line, rightColX, doc.y, { width: 180, align: "right" })
  }

  if (recipientLines.length > 0) {
    let ry = addrStartY
    doc.font("Helvetica-Bold").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
    doc.text(recipientLines[0], PAGE_MARGIN, ry, { width: 250 })
    doc.font("Helvetica").fillColor(MUTED_COLOR)
    for (const line of recipientLines.slice(1)) {
      ry = doc.y
      doc.text(line, PAGE_MARGIN, ry, { width: 250 })
    }
  }

  const addrBottomY = Math.max(doc.y, addrStartY + 40)
  doc.y = addrBottomY + SECTION_GAP
  doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(MUTED_COLOR)
  doc.text(formatDate(snapshot.reportDate) || "—", PAGE_MARGIN, doc.y)
  doc.fillColor(TEXT_COLOR)
  doc.y = doc.y + SECTION_GAP

  doc
    .font("Helvetica-Bold")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(snapshot.reportTitle, { lineGap: LINE_GAP })

  doc.x = PAGE_MARGIN
  doc.y = doc.y + SECTION_GAP
}

function drawProgressReportFixedHeader(
  doc: PDFKit.PDFDocument,
  snapshot: ReportSnapshot
) {
  doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
  doc.text(
    `Client name: ${clientNameOnRecord({ firstName: snapshot.client.firstName, lastName: snapshot.client.lastName  })}`,
    PAGE_MARGIN,
    doc.y,
    { lineGap: LINE_GAP }
  )
  if (snapshot.client.dateOfBirth) {
    doc.text(`Date of birth: ${formatDate(snapshot.client.dateOfBirth) || "—"}`, {
      lineGap: LINE_GAP,
    })
  }
  doc.x = PAGE_MARGIN
  doc.y = doc.y + SECTION_GAP

  if (snapshot.fundingApproval) {
    const fa = snapshot.fundingApproval
    doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
    doc.text(`Approval type: ${fa.approvalTypeName}`, { lineGap: LINE_GAP })
    if (fa.startDate) {
      doc.text(`Approval date: ${formatDate(fa.startDate) || "—"}`, {
        lineGap: LINE_GAP,
      })
    }
    doc.text(
      `Progress: ${fa.appointmentsAttended} of ${fa.appointmentsApproved ?? "?"} appointments attended`,
      { lineGap: LINE_GAP }
    )
    doc.x = PAGE_MARGIN
    doc.y = doc.y + SECTION_GAP
  }

  if (!snapshot.fundingApproval && snapshot.dateRangeStart && snapshot.dateRangeEnd) {
    doc
      .font("Helvetica-Bold")
      .fontSize(BASE_FONT_SIZE)
      .fillColor(TEXT_COLOR)
      .text("Reporting period: ", { continued: true, lineGap: LINE_GAP })
    doc
      .font("Helvetica")
      .text(
        `${formatDate(snapshot.dateRangeStart)} – ${formatDate(snapshot.dateRangeEnd)}`,
        { lineGap: LINE_GAP }
      )
    doc.y = doc.y + SECTION_GAP
  }
}

/** Every score table in a report PDF is drawn here, with its heading. */
function drawReportTables(doc: PDFKit.PDFDocument, tables: ScoreTableData[]) {
  for (const table of tables) {
    if (table.rows.length === 0) continue
    if (table.title) instrumentHeading(doc, table.title)
    drawScoreTable(doc, table)
  }
}

function drawTargetTables(doc: PDFKit.PDFDocument, tables: ScoreTableData[]) {
  for (const table of tables) {
    doc.moveDown(0.3)
    drawReportTables(doc, [table])
  }
}

function drawAssessmentDataTables(
  doc: PDFKit.PDFDocument,
  snapshot: ReportSnapshot
) {
  const { phq9, gad7, assist, asq, btp } = reportScoreTables(snapshot)
  if ([phq9, gad7, assist, asq, ...btp].every((t) => t.rows.length === 0)) return

  sectionHeading(doc, "Assessment Data")
  drawReportTables(doc, [
    phq9,
    gad7,
    ...(snapshot.assistEnabled ? [assist] : []),
    asq,
  ])
  drawTargetTables(doc, btp)
}

function drawBackgroundReportBody(doc: PDFKit.PDFDocument, snapshot: ReportSnapshot) {
  doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
  doc.text(
    `Client name: ${clientNameOnRecord({ firstName: snapshot.client.firstName, lastName: snapshot.client.lastName  })}`,
    PAGE_MARGIN,
    doc.y,
    { lineGap: LINE_GAP }
  )
  if (snapshot.client.dateOfBirth) {
    doc.text(`Date of birth: ${formatDate(snapshot.client.dateOfBirth) || "—"}`, {
      lineGap: LINE_GAP,
    })
  }
  doc.x = PAGE_MARGIN
  doc.y = doc.y + SECTION_GAP

  if (isLetterBodyDoc(snapshot.letterBodyJson)) {
    renderLetterBodyPdf(doc, snapshot.letterBodyJson, {
      groupHeading,
      bodyText: (pdfDoc, text) => bodyText(pdfDoc, text, { width: CONTENT_WIDTH }),
    })
  }
  drawSignature(doc, snapshot)
}

function drawProgressReportBody(doc: PDFKit.PDFDocument, snapshot: ReportSnapshot) {
  if (isLetterBodyDoc(snapshot.letterBodyJson)) {
    drawProgressReportFixedHeader(doc, snapshot)
    renderLetterBodyPdf(doc, snapshot.letterBodyJson, {
      groupHeading,
      bodyText: (pdfDoc, text) =>
        bodyText(pdfDoc, text, { width: CONTENT_WIDTH }),
    })
    drawSignature(doc, snapshot)
    drawAssessmentDataTables(doc, snapshot)
    return
  }

  drawProgressReportFixedHeader(doc, snapshot)

  const tables = reportScoreTables(snapshot)

  const referrerFirstName =
    snapshot.recipient?.type === "referrer"
      ? snapshot.recipient.firstName ||
        snapshot.recipient.name?.split(" ")[0] ||
        null
      : null

  if (referrerFirstName) {
    doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
    doc.text(`Dear ${referrerFirstName},`, PAGE_MARGIN, doc.y, {
      lineGap: LINE_GAP,
    })
    doc.moveDown(0.4)
    doc.text(
      `Thank you for your referral of ${clientNameOnRecord({ firstName: snapshot.client.firstName, lastName: snapshot.client.lastName  })}. ` +
        `This is a progress report for your review.`,
      { lineGap: LINE_GAP, width: PAGE_WIDTH - PAGE_MARGIN * 2 }
    )
    doc.y = doc.y + SECTION_GAP
  }

  const ongoing = [tables.phq9, tables.gad7, tables.assist]
  if (ongoing.some((table) => table.rows.length > 0)) {
    groupHeading(doc, "Ongoing objective assessments")
    drawReportTables(doc, ongoing)
  }

  if (tables.asq.rows.length > 0) {
    groupHeading(doc, "Risk assessments")
    drawReportTables(doc, [tables.asq])
  }

  if (tables.btp.length > 0) {
    groupHeading(doc, "Treatment plan progress")

    if (snapshot.therapeuticTarget) {
      doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
      doc.moveDown(0.3)
      doc.text(
        `${snapshot.client.firstName} has chosen a therapeutic target of: ${snapshot.therapeuticTarget}.`,
        PAGE_MARGIN,
        doc.y,
        { lineGap: LINE_GAP, width: PAGE_WIDTH - PAGE_MARGIN * 2 }
      )
      doc.moveDown(0.4)
      doc.text(
        `Below are the behavioural targets selected by ${snapshot.client.firstName}, ` +
          `and their self-assessment of progress across the referral period.`,
        PAGE_MARGIN,
        doc.y,
        { lineGap: LINE_GAP, width: PAGE_WIDTH - PAGE_MARGIN * 2 }
      )
      doc.y = doc.y + SECTION_GAP * 0.75
    }

    drawTargetTables(doc, tables.btp)
  }

  if (snapshot.clinicalSummaryText?.trim()) {
    sectionHeading(doc, "Clinical summary")
    bodyText(doc, snapshot.clinicalSummaryText.trim())
  }

  if (snapshot.recommendationsText?.trim()) {
    sectionHeading(doc, "Recommendations")
    bodyText(doc, snapshot.recommendationsText.trim())
  }

  drawSignature(doc, snapshot)
}

function drawReferralAcknowledgementBody(
  doc: PDFKit.PDFDocument,
  snapshot: ReportSnapshot
) {
  if (isLetterBodyDoc(snapshot.letterBodyJson)) {
    drawProgressReportFixedHeader(doc, snapshot)
    renderLetterBodyPdf(doc, snapshot.letterBodyJson, {
      groupHeading,
      bodyText: (pdfDoc, text) =>
        bodyText(pdfDoc, text, { width: CONTENT_WIDTH }),
    })
    drawSignature(doc, snapshot)
    return
  }

  drawLegacyReferralAcknowledgementBody(doc, snapshot)
  drawSignature(doc, snapshot)
}

function drawLegacyReferralAcknowledgementBody(
  doc: PDFKit.PDFDocument,
  snapshot: ReportSnapshot
) {
  const fa = snapshot.fundingApproval
  const notes = snapshot.clinicalSummaryText?.trim()
  const referrerFirstName = snapshot.recipient?.firstName?.trim() || null

  doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
  doc.text(
    `Client name: ${clientNameOnRecord({ firstName: snapshot.client.firstName, lastName: snapshot.client.lastName  })}`,
    PAGE_MARGIN,
    doc.y,
    { lineGap: LINE_GAP }
  )
  if (snapshot.client.dateOfBirth) {
    doc.text(`Date of birth: ${formatDate(snapshot.client.dateOfBirth) || "—"}`, {
      lineGap: LINE_GAP,
    })
  }
  doc.y = doc.y + SECTION_GAP

  if (fa) {
    doc.font("Helvetica").fontSize(BASE_FONT_SIZE).fillColor(TEXT_COLOR)
    if (fa.approvalTypeName) {
      doc.text(`Approval type: ${fa.approvalTypeName}`, { lineGap: LINE_GAP })
    }
    if (fa.startDate) {
      doc.text(`Approval date: ${formatDate(fa.startDate) || "—"}`, {
        lineGap: LINE_GAP,
      })
    }
    doc.text(
      `Progress: ${fa.appointmentsAttended} of ${fa.appointmentsApproved ?? "?"} appointments attended`,
      { lineGap: LINE_GAP }
    )
    doc.y = doc.y + SECTION_GAP
  }

  bodyText(doc, `Dear ${referrerFirstName ?? "Colleague"},`)
  doc.moveDown(0.5)

  bodyText(
    doc,
    `Thank you for your referral of ${clientNameOnRecord({ firstName: snapshot.client.firstName, lastName: snapshot.client.lastName  })}. ` +
      `I am writing to confirm that the referral has been received and treatment has commenced.`
  )
  doc.moveDown(0.5)

  bodyText(
    doc,
    `I will update you with progress in due course. Please do not hesitate to contact me ` +
      `should you require any further information.`
  )

  if (notes) {
    doc.moveDown(0.5)
    bodyText(doc, notes)
  }

  doc.moveDown(0.5)
  bodyText(doc, "Yours sincerely,")
}

function drawSignature(doc: PDFKit.PDFDocument, snapshot: ReportSnapshot) {
  // See the matching note in report-document.tsx's SignatureBlock —
  // fullName is already formatPractitionerName's output and must not have
  // title re-prepended here.
  const practitionerLines = snapshot.practitioner.fullName
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)

  doc.moveDown(2)

  if (snapshot.practitioner.signatureDataUrl) {
    try {
      const base64Data = snapshot.practitioner.signatureDataUrl.replace(
        /^data:image\/\w+;base64,/,
        ""
      )
      const imgBuffer = Buffer.from(base64Data, "base64")
      doc.image(imgBuffer, PAGE_MARGIN, doc.y, { height: 48 })
      doc.y = doc.y + 56
    } catch {
      doc.moveDown(2)
    }
  } else {
    doc.moveDown(2)
  }

  for (let i = 0; i < practitionerLines.length; i++) {
    if (i === 0) {
      doc
        .font("Helvetica-Bold")
        .fontSize(BASE_FONT_SIZE)
        .fillColor(TEXT_COLOR)
        .text(practitionerLines[i], { lineGap: LINE_GAP })
    } else {
      mutedText(doc, practitionerLines[i])
    }
  }
}

export function generateReportPdf(snapshot: ReportSnapshot): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: PAGE_MARGIN })
    const chunks: Buffer[] = []

    doc.on("data", (chunk) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)

    const templateKey = resolveTemplateKey(snapshot.templateKey)

    drawLetterHeader(doc, snapshot)

    if (templateKey === "referral_acknowledgement") {
      drawReferralAcknowledgementBody(doc, snapshot)
    } else if (templateKey === "background_report") {
      drawBackgroundReportBody(doc, snapshot)
    } else {
      drawProgressReportBody(doc, snapshot)
    }

    doc.end()
  })
}
