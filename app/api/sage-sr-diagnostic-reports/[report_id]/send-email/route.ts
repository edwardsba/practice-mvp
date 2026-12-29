import { and, eq } from "drizzle-orm"

import { clients, sageSrDiagnosticReports } from "@/db/schema"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import { sendDocumentEmail } from "@/lib/email/send-document-email"
import { buildSageSrDiagnosticReportFilename } from "@/lib/reports/filename-sage-sr-diagnostic"
import { resolveSageSrDiagnosticReportContent } from "@/lib/reports/generate-sage-sr-diagnostic-pdf"
import { getOrGenerateSageSrDiagnosticPdfBuffer } from "@/lib/reports/get-sage-sr-diagnostic-pdf-buffer"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ report_id: string }> }
) {
  const { report_id: reportId } = await params

  return sendDocumentEmail(request, async (sender) => {
    const [row] = await db
      .select()
      .from(sageSrDiagnosticReports)
      .where(
        and(
          eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, reportId),
          eq(sageSrDiagnosticReports.practiceId, sender.practiceId)
        )
      )
      .limit(1)
    if (!row) return { error: "Report not found.", status: 404 }

    const content = resolveSageSrDiagnosticReportContent(
      row.editedContentJson,
      row.generatedContentJson
    )
    if (!content) return { error: "Invalid report content.", status: 500 }

    const [client] = await db
      .select({
        firstName: clients.firstName,
        lastName: clients.lastName,
        dateOfBirth: clients.dateOfBirth,
      })
      .from(clients)
      .where(eq(clients.clientId, row.clientId))
      .limit(1)
    if (!client) return { error: "Client not found.", status: 404 }

    const title = REPORT_TEMPLATE_LABELS.sage_sr_diagnostic
    const clientName = clientNameOnRecord(client)
    const variables: ReportEmailVariables = {
      recipient_name: "Colleague",
      client_name: clientName,
      report_title: title,
      report_title_lower: title.toLowerCase(),
      practice_name: sender.practiceName,
      practitioner_name: sender.practitionerName,
    }
    const meta = {
      title,
      clientName,
      dateOfBirth: client.dateOfBirth,
      reportDate: row.reportDate,
      practiceName: sender.practiceName,
    }

    return {
      clientId: row.clientId,
      type: "report",
      about: {
        eventType: "report.emailed",
        entityType: "sage_sr_diagnostic_report",
        entityId: reportId,
      },
      variables,
      filename: buildSageSrDiagnosticReportFilename(meta, client.lastName, client.firstName),
      pdf: () =>
        getOrGenerateSageSrDiagnosticPdfBuffer(
          row.pdfStoragePath,
          reportId,
          row.clientId,
          sender.practiceId,
          meta,
          content
        ),
    }
  })
}
