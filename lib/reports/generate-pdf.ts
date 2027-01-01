import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { drawSections } from "@/lib/pdf/draw-sections"
import { makePdf } from "@/lib/pdf/pdf-document"
import { renderLetterBodyPdf } from "@/lib/reports/render-letter-body-pdf"
import {
  practiceLines,
  recipientLines,
  reportDetails,
  reportResultSections,
  signatureLines,
} from "@/lib/reports/sections"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { asTyped } from "@/lib/ui/title-words"

export function generateReportPdf(snapshot: ReportSnapshot, draft = false): Promise<Buffer> {
  return makePdf(
    {
      title: asTyped(snapshot.reportTitle),
      draft,
      clientName: clientNameOnRecord({
        firstName: snapshot.client.firstName,
        lastName: snapshot.client.lastName,
      }),
      dateOfBirth: snapshot.client.dateOfBirth || undefined,
      details: reportDetails(snapshot),
      top: {
        kind: "letter",
        practice: practiceLines(snapshot),
        recipient: recipientLines(snapshot),
        date: formatDate(snapshot.reportDate) || null,
      },
    },
    (pdf) => {
      if (snapshot.letterBodyJson) renderLetterBodyPdf(pdf, snapshot.letterBodyJson)
      pdf.signature({
        image: snapshot.practitioner.signatureDataUrl,
        lines: signatureLines(snapshot),
      })
      drawSections(pdf, reportResultSections(snapshot))
    }
  )
}
