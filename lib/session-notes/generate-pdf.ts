import PDFDocument from "pdfkit"

import type {
  SessionNoteAssessmentResult,
  SessionNoteAsqResult,
  SessionNoteBtpTarget,
  SessionNoteCrisisPlanInfo,
  SessionNoteNextAppointment,
} from "@/lib/session-notes/load-context"
import { drawScoreTable } from "@/lib/pdf/draw-score-table"
import type { ScoreTableData } from "@/lib/score-table/score-table"
import { sessionNoteScoreTables } from "@/lib/score-table/session-note-score-tables"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"

const PAGE_MARGIN = 50
const BASE_FONT_SIZE = 10
const LINE_GAP = 4
const TEXT_COLOR = "#111111"
const MUTED_COLOR = "#555555"

export type SessionNotePdfData = {
  clientId: string
  clientName: string
  dateOfBirth: string | null
  sessionDate: string
  sessionTime: string | null
  therapeuticTarget: string | null
  btpTargets: SessionNoteBtpTarget[]
  assessments: SessionNoteAssessmentResult[]
  assistResult: SessionNoteAssessmentResult | null
  mseSentence: string | null
  asqResult: SessionNoteAsqResult
  crisisPlan: SessionNoteCrisisPlanInfo
  practitionerNotes: string | null
  nextAppointment: SessionNoteNextAppointment
  practitionerName: string
  practitionerTitle: string | null
  practitionerDisplayName: string
}

function bodyText(doc: PDFKit.PDFDocument, text: string, options: PDFKit.Mixins.TextOptions = {}) {
  doc
    .font("Helvetica")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP, ...options })
}

/** The table, or its own words when there is nothing to show. */
function scoresOrEmpty(doc: PDFKit.PDFDocument, table: ScoreTableData) {
  if (table.rows.length === 0) bodyText(doc, table.empty)
  else drawScoreTable(doc, table)
}

function sectionLabel(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.75)
  doc
    .font("Helvetica-BoldOblique")
    .fontSize(BASE_FONT_SIZE)
    .fillColor(TEXT_COLOR)
    .text(text, { lineGap: LINE_GAP })
  doc.moveDown(0.4)
}

export function generateSessionNotePdf(data: SessionNotePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: PAGE_MARGIN })
    const chunks: Buffer[] = []

    doc.on("data", (chunk) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)

    const tables = sessionNoteScoreTables(data)

    // Title
    doc
      .font("Helvetica-Bold")
      .fontSize(BASE_FONT_SIZE)
      .fillColor(TEXT_COLOR)
      .text("Confidential Session Note", { lineGap: LINE_GAP })
    doc.moveDown(0.75)

    // Client / session meta
    bodyText(doc, `Client: ${data.clientName} (DOB: ${formatDate(data.dateOfBirth) || "—"})`)
    bodyText(
      doc,
      `Session: ${formatDateWithWeekday(data.sessionDate)}, ${formatTime(data.sessionTime) || "—"}`
    )

    // Mental Status Examination — above Objective Measures / Risk, matching page order
    if (data.mseSentence) {
      sectionLabel(doc, "Mental Status Examination")
      bodyText(doc, data.mseSentence)
    }

    // Mood Assessment
    sectionLabel(doc, "Mood Assessment")
    scoresOrEmpty(doc, tables.mood)

    // Risk Assessment
    sectionLabel(doc, "Risk Assessment")
    scoresOrEmpty(doc, tables.asq)
    doc.moveDown(0.3)
    bodyText(
      doc,
      `Current crisis plan: ${
        data.crisisPlan
          ? `v${data.crisisPlan.versionNumber}, ${formatDateWithWeekday(data.crisisPlan.dateOfPlan)}`
          : "—"
      }`
    )

    // Treatment Plan Progress
    sectionLabel(doc, "Treatment Plan Progress")
    bodyText(doc, `Therapeutic target: ${data.therapeuticTarget || "No treatment plan"}`)
    doc.moveDown(0.3)
    scoresOrEmpty(doc, tables.btp)
    if (tables.assist) {
      doc.moveDown(0.3)
      scoresOrEmpty(doc, tables.assist)
    }

    // Notes
    sectionLabel(doc, "Notes")
    bodyText(doc, data.practitionerNotes?.trim() || "—")

    // Next appointment
    doc.moveDown(0.6)
    doc
      .font("Helvetica-Oblique")
      .fontSize(BASE_FONT_SIZE)
      .fillColor(TEXT_COLOR)
      .text("Next Appointment ", { continued: true, lineGap: LINE_GAP })
      .font("Helvetica")
      .text(data.nextAppointment?.label ?? "No upcoming appointment", {
        lineGap: LINE_GAP,
      })

    // Signature
    doc.moveDown(2.5)
    const signatureY = doc.y
    doc
      .moveTo(PAGE_MARGIN, signatureY + 30)
      .lineTo(PAGE_MARGIN + 220, signatureY + 30)
      .strokeColor("#666666")
      .lineWidth(0.5)
      .stroke()
    doc
      .font("Helvetica")
      .fontSize(BASE_FONT_SIZE)
      .fillColor(MUTED_COLOR)
      .text("Practitioner signature", PAGE_MARGIN, signatureY)
    doc
      .fontSize(BASE_FONT_SIZE)
      .fillColor(TEXT_COLOR)
      .text(data.practitionerDisplayName || "—", PAGE_MARGIN, signatureY + 36)

    doc.end()
  })
}
