import type { SageSrDiagnosticReportContent } from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"
import { formatDate } from "@/lib/dates/format"
import { makePdf } from "@/lib/pdf/pdf-document"
import { SAGE_SR_WORDS, sageSrSections } from "@/lib/reports/sage-sr-sections"
import { asTyped } from "@/lib/ui/title-words"

export type SageSrDiagnosticReportPdfMeta = {
  title: string
  clientName: string
  dateOfBirth: string | null
  reportDate: string | null
  practiceName: string
}

export function resolveSageSrDiagnosticReportContent(
  edited: unknown,
  generated: unknown
): SageSrDiagnosticReportContent | null {
  const candidate = edited ?? generated
  if (!candidate || typeof candidate !== "object") return null
  const content = candidate as SageSrDiagnosticReportContent
  if (typeof content.exclusionClause !== "string" || !content.core) return null
  return content
}

export function generateSageSrDiagnosticReportPdf(
  meta: SageSrDiagnosticReportPdfMeta,
  content: SageSrDiagnosticReportContent,
  draft = false
): Promise<Buffer> {
  return makePdf(
    {
      title: asTyped(meta.title),
      draft,
      clientName: meta.clientName,
      dateOfBirth: meta.dateOfBirth,
      details: [{ label: SAGE_SR_WORDS.reportDate, value: formatDate(meta.reportDate) }],
      top: { kind: "record", practiceName: meta.practiceName },
    },
    (pdf) => {
      if (content.introduction) pdf.text(content.introduction)
      pdf.notice(content.exclusionClause)
      for (const section of sageSrSections(content)) {
        pdf.heading(section.title)
        if (section.warning) pdf.warning(section.warning)
        for (const text of section.paragraphs) pdf.text(text)
      }
    }
  )
}
