import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { makePdf, type Pdf, type PdfDetail } from "@/lib/pdf/pdf-document"
import { isLetterBodyDoc } from "@/lib/reports/letter-body-types"
import { renderLetterBodyPdf } from "@/lib/reports/render-letter-body-pdf"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { resolveTemplateKey } from "@/lib/reports/templates"
import { reportScoreTables } from "@/lib/score-table/report-score-tables"
import type { ScoreTableData } from "@/lib/score-table/score-table"

/** An address as the lines of a letter. */
const addressLines = (address: string | null | undefined): string[] =>
  (address ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)

function recipientLines(recipient: ReportSnapshot["recipient"]): string[] {
  if (!recipient || recipient.type === "none") return []
  const name =
    [recipient.title, recipient.firstName, recipient.lastName]
      .filter(Boolean)
      .join(" ") || recipient.name
  return [
    ...(name ? [name] : []),
    ...(recipient.organisationName ? [recipient.organisationName] : []),
    ...addressLines(recipient.streetAddress),
    ...(recipient.postalAddress !== recipient.streetAddress
      ? addressLines(recipient.postalAddress)
      : []),
  ]
}

/**
 * What the report covers: the funding approval, or the dates. A background
 * report has neither, and an older acknowledgement never gave its dates.
 */
function reportDetails(snapshot: ReportSnapshot): PdfDetail[] {
  const templateKey = resolveTemplateKey(snapshot.templateKey)
  if (templateKey === "background_report") return []
  const approval = snapshot.fundingApproval
  if (approval) {
    return [
      { label: "Approval type", value: approval.approvalTypeName },
      ...(approval.startDate
        ? [{ label: "Approval date", value: formatDate(approval.startDate) }]
        : []),
      {
        label: "Progress",
        value: `${approval.appointmentsAttended} of ${approval.appointmentsApproved ?? "?"} appointments attended`,
      },
    ]
  }
  if (templateKey === "referral_acknowledgement" && !isLetterBodyDoc(snapshot.letterBodyJson)) {
    return []
  }
  if (snapshot.dateRangeStart && snapshot.dateRangeEnd) {
    return [
      {
        label: "Reporting period",
        value: `${formatDate(snapshot.dateRangeStart)} – ${formatDate(snapshot.dateRangeEnd)}`,
      },
    ]
  }
  return []
}

/** A report leaves out a table with nothing in it. */
function tablesWithRows(pdf: Pdf, tables: ScoreTableData[]) {
  for (const table of tables) if (table.rows.length > 0) pdf.table(table)
}

const hasRows = (tables: ScoreTableData[]) => tables.some((table) => table.rows.length > 0)

function signature(pdf: Pdf, snapshot: ReportSnapshot) {
  // fullName is already formatPractitionerName's output, title included. See the
  // matching note on SignatureBlock in report-document.tsx.
  pdf.signature({
    image: snapshot.practitioner.signatureDataUrl,
    lines: snapshot.practitioner.fullName.split(/\r\n|\r|\n/),
  })
}

function assessmentData(pdf: Pdf, snapshot: ReportSnapshot) {
  const { mood, asq, btp } = reportScoreTables(snapshot)
  const tables = [...mood, asq, ...btp]
  if (!hasRows(tables)) return
  pdf.heading("Assessment Data")
  tablesWithRows(pdf, tables)
}

/** A progress report from before letters had a body of their own. */
function olderProgressReport(pdf: Pdf, snapshot: ReportSnapshot, clientName: string) {
  const { mood, asq, btp } = reportScoreTables(snapshot)
  const recipient = snapshot.recipient
  const referrerFirstName =
    recipient?.type === "referrer"
      ? recipient.firstName || recipient.name?.split(" ")[0] || null
      : null

  if (referrerFirstName) {
    pdf.text(`Dear ${referrerFirstName},`)
    pdf.text(
      `Thank you for your referral of ${clientName}. This is a progress report for your review.`
    )
  }
  if (hasRows(mood)) {
    pdf.heading("Ongoing objective assessments")
    tablesWithRows(pdf, mood)
  }
  if (hasRows([asq])) {
    pdf.heading("Risk assessments")
    pdf.table(asq)
  }
  if (btp.length > 0) {
    pdf.heading("Treatment plan progress")
    if (snapshot.therapeuticTarget) {
      const { firstName } = snapshot.client
      pdf.text(`${firstName} has chosen a therapeutic target of: ${snapshot.therapeuticTarget}.`)
      pdf.text(
        `Below are the behavioural targets selected by ${firstName}, ` +
          `and their self-assessment of progress across the referral period.`
      )
    }
    tablesWithRows(pdf, btp)
  }
  if (snapshot.clinicalSummaryText?.trim()) {
    pdf.heading("Clinical summary")
    pdf.text(snapshot.clinicalSummaryText.trim())
  }
  if (snapshot.recommendationsText?.trim()) {
    pdf.heading("Recommendations")
    pdf.text(snapshot.recommendationsText.trim())
  }
}

/** A referral acknowledgement from before letters had a body of their own. */
function olderReferralAcknowledgement(pdf: Pdf, snapshot: ReportSnapshot, clientName: string) {
  pdf.text(`Dear ${snapshot.recipient?.firstName?.trim() || "Colleague"},`)
  pdf.text(
    `Thank you for your referral of ${clientName}. ` +
      `I am writing to confirm that the referral has been received and treatment has commenced.`
  )
  pdf.text(
    `I will update you with progress in due course. Please do not hesitate to contact me ` +
      `should you require any further information.`
  )
  const notes = snapshot.clinicalSummaryText?.trim()
  if (notes) pdf.text(notes)
  pdf.text("Yours sincerely,")
}

export function generateReportPdf(snapshot: ReportSnapshot, draft = false): Promise<Buffer> {
  const templateKey = resolveTemplateKey(snapshot.templateKey)
  const clientName = clientNameOnRecord({
    firstName: snapshot.client.firstName,
    lastName: snapshot.client.lastName,
  })

  return makePdf(
    {
      title: snapshot.reportTitle,
      draft,
      clientName,
      dateOfBirth: snapshot.client.dateOfBirth || undefined,
      details: reportDetails(snapshot),
      top: {
        kind: "letter",
        practice: [
          snapshot.practice.practiceName,
          ...addressLines(snapshot.practice.practiceAddress),
        ],
        recipient: recipientLines(snapshot.recipient),
        date: formatDate(snapshot.reportDate) || null,
      },
    },
    (pdf) => {
      const letter = isLetterBodyDoc(snapshot.letterBodyJson) ? snapshot.letterBodyJson : null
      const isProgress =
        templateKey !== "referral_acknowledgement" && templateKey !== "background_report"

      if (letter) renderLetterBodyPdf(pdf, letter)
      else if (templateKey === "referral_acknowledgement") {
        olderReferralAcknowledgement(pdf, snapshot, clientName)
      } else if (isProgress) olderProgressReport(pdf, snapshot, clientName)

      signature(pdf, snapshot)
      if (letter && isProgress) assessmentData(pdf, snapshot)
    }
  )
}
