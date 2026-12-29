import type { SageSrDiagnosticReportContent } from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"
import { formatDate } from "@/lib/dates/format"
import { makePdf } from "@/lib/pdf/pdf-document"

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
  const { background, core, personality } = content
  return makePdf(
    {
      title: meta.title,
      draft,
      clientName: meta.clientName,
      dateOfBirth: meta.dateOfBirth,
      details: [{ label: "Report date", value: formatDate(meta.reportDate) }],
      top: { kind: "record", practiceName: meta.practiceName },
    },
    (pdf) => {
      const paragraphs = (texts: (string | null | undefined)[]) => {
        for (const text of texts) if (text) pdf.text(text)
      }

      paragraphs([content.introduction])
      pdf.notice(content.exclusionClause)

      if (background) {
        pdf.heading("Background")
        paragraphs([
          background.opening,
          background.background,
          background.adverseChildhoodEvents,
          background.currentFunctioning,
          background.safetyAndStability,
          background.treatmentEngagement,
        ])
      }

      pdf.heading("Core")
      if (core.alertsSentence) pdf.warning(core.alertsSentence)
      paragraphs([
        ...core.paragraphs.map((item) => item.paragraph),
        core.furtherEvaluationSentence,
        core.absentOrMinimalSentence,
      ])

      if (personality) {
        pdf.heading("Personality")
        paragraphs([
          ...personality.paragraphs.map((item) => item.paragraph),
          personality.belowThresholdSentence,
        ])
      }
    }
  )
}
