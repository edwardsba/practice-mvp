import { and, eq } from "drizzle-orm"

import { clients, simpleReports } from "@/db/schema"
import { clientNameOnRecord, clientNameToGreet } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import { sendDocumentEmail } from "@/lib/email/send-document-email"
import { buildReportFilename } from "@/lib/reports/filename"
import { getOrGenerateReportPdfBuffer } from "@/lib/reports/get-pdf-buffer"
import { parseReportSnapshot } from "@/lib/reports/snapshot"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ report_id: string }> }
) {
  const { report_id: reportId } = await params

  return sendDocumentEmail(request, async (sender) => {
    const [row] = await db
      .select()
      .from(simpleReports)
      .where(
        and(
          eq(simpleReports.simpleReportId, reportId),
          eq(simpleReports.practiceId, sender.practiceId)
        )
      )
      .limit(1)
    if (!row) return { error: "Report not found.", status: 404 }

    const snapshot = parseReportSnapshot(row.valuesSnapshotJson)
    if (!snapshot) return { error: "Invalid report snapshot.", status: 500 }

    const [client] = await db
      .select({
        firstName: clients.firstName,
        lastName: clients.lastName,
        preferredName: clients.preferredName,
      })
      .from(clients)
      .where(eq(clients.clientId, row.clientId))
      .limit(1)
    if (!client) return { error: "Client not found.", status: 404 }

    const variables: ReportEmailVariables = {
      recipient_name:
        snapshot.recipient?.type === "referrer"
          ? snapshot.recipient.name || "Colleague"
          : clientNameToGreet(client),
      client_name: clientNameOnRecord(client),
      report_title: snapshot.reportTitle,
      report_title_lower: snapshot.reportTitle.toLowerCase(),
      practice_name: sender.practiceName,
      practitioner_name: sender.practitionerName,
    }

    return {
      clientId: row.clientId,
      type: "report",
      about: { eventType: "report.emailed", entityType: "simple_report", entityId: reportId },
      variables,
      filename: buildReportFilename(
        snapshot,
        row.reportDate ? String(row.reportDate) : null,
        client.lastName,
        client.firstName
      ),
      pdf: () =>
        getOrGenerateReportPdfBuffer(
          row.pdfStoragePath,
          reportId,
          row.clientId,
          sender.practiceId,
          snapshot
        ),
    }
  })
}
