import { and, eq } from "drizzle-orm"

import { clients, sageSrDiagnosticReports } from "@/db/schema"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import { documentPdf } from "@/lib/documents/documents"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import { sendDocumentEmail } from "@/lib/email/send-document-email"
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

    const [client] = await db
      .select({
        firstName: clients.firstName,
        lastName: clients.lastName,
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
    return {
      type: "report",
      about: {
        eventType: "report.emailed",
        entityType: "sage_sr_diagnostic_report",
        entityId: reportId,
      },
      variables,
      ...(await documentPdf("sage_sr_report", reportId, sender.practiceId)),
    }
  })
}
