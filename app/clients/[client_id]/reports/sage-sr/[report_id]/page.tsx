import { and, eq } from "drizzle-orm"
import { notFound } from "next/navigation"

import { SageSrDiagnosticReportEditor } from "@/app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { SageSrDiagnosticReportContentView } from "@/components/report/sage-sr-diagnostic-report-content-view"

import { DocumentMenu } from "@/components/shared/document-menu"
import { SectionCard } from "@/components/shared/section-card"
import { StatusBadge } from "@/components/ui/status-badge"
import { clients, sageSrDiagnosticReports } from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { resolveSageSrDiagnosticReportContent } from "@/lib/reports/generate-sage-sr-diagnostic-pdf"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"
import { REPORT_STATUS_CONFIG } from "@/lib/status"
import { documentPaperClass } from "@/lib/ui/status-colours"

import "@/components/report/report-print.css"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"

/**
 * Saved-report view for a SAGE-SR Diagnostic Report. Drafts render the editable
 * working copy (editedContentJson seeded from generatedContentJson at save time);
 * finalised reports are read-only and expose Download PDF / Send Report. There is
 * still no edit-after-finalise / new-version flow for this report type.
 */
export default async function SavedSageSrDiagnosticReportPage({
  params,
}: {
  params: Promise<{ client_id: string; report_id: string }>
}) {
  const { client_id: clientId, report_id: reportId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true),
      ),
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const [report] = await db
    .select({
      sageSrDiagnosticReportId:
        sageSrDiagnosticReports.sageSrDiagnosticReportId,
      reportStatus: sageSrDiagnosticReports.reportStatus,
      reportDate: sageSrDiagnosticReports.reportDate,
      versionNumber: sageSrDiagnosticReports.versionNumber,
      isCurrentVersion: sageSrDiagnosticReports.isCurrentVersion,
      generatedContentJson: sageSrDiagnosticReports.generatedContentJson,
      editedContentJson: sageSrDiagnosticReports.editedContentJson,
    })
    .from(sageSrDiagnosticReports)
    .where(
      and(
        eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, reportId),
        eq(sageSrDiagnosticReports.clientId, clientId),
        eq(sageSrDiagnosticReports.practiceId, context.practiceId),
      ),
    )
    .limit(1)

  if (!report) {
    notFound()
  }

  const content = resolveSageSrDiagnosticReportContent(
    report.editedContentJson,
    report.generatedContentJson,
  )
  if (!content) {
    notFound()
  }

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const reportTitle = REPORT_TEMPLATE_LABELS.sage_sr_diagnostic
  const isFinalised = report.reportStatus === "finalised"
  const reportsListUrl = `/clients/${clientId}/reports`

  const emailContext = isFinalised
    ? await getQuestionnaireEmailContext(
        context.practiceId,
        context.practitionerProfileId,
      )
    : null

  recordView(context, {
    clientId,
    eventType: "report.viewed",
    entityType: "sage_sr_diagnostic_report",
    entityId: reportId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/reports/sage-sr/[report_id]">
        <div className="no-print">
          <PageHeader
            page="/clients/[client_id]/reports/sage-sr/[report_id]"
            data={{ clientId, clientName, reportId }}
            kicker="Report"
            title={clientName}
            summary={reportTitle}
            badge={
              <StatusBadge
                status={report.reportStatus}
                statusMap={REPORT_STATUS_CONFIG}
              />
            }
          />
        </div>

        <SectionCard
          title="Status"
          screenOnly
          corner={
            isFinalised ? (
              <DocumentMenu
                label="Report menu"
                downloadHref={`/api/sage-sr-diagnostic-reports/${reportId}/pdf`}
                sendLabel="Send report"
                send={{
                  kind: "report",
                  reportId,
                  defaultTo: "",
                  addressOptions: [],
                  sendEndpoint: `/api/sage-sr-diagnostic-reports/${reportId}/send-email`,
                  templateVariables: {
                    recipient_name: "Colleague",
                    client_name: clientName,
                    report_title: reportTitle,
                    report_title_lower: reportTitle.toLowerCase(),
                    practice_name:
                      emailContext?.practiceName ?? "your practice",
                    practitioner_name:
                      emailContext?.practitionerName ?? "your practitioner",
                  },
                }}
              />
            ) : undefined
          }
        >
          <DetailList>
            <DetailLine
              label="Report date"
              value={
                report.reportDate?.trim() ? (
                  formatDate(report.reportDate)
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Report status"
              value={`Version ${report.versionNumber}${report.isCurrentVersion ? " · Current" : " · Superseded"}`}
            />
          </DetailList>
        </SectionCard>

        {isFinalised ? (
          <div id="report-print-area" className="report-print-area">
            <div
              className={`rounded-xl border ${documentPaperClass} p-8 shadow-sm`}
            >
              <SageSrDiagnosticReportContentView
                title={reportTitle}
                content={content}
                showNoPdfCaveat={false}
              />
            </div>
          </div>
        ) : (
          <SageSrDiagnosticReportEditor
            clientId={clientId}
            reportId={reportId}
            title={reportTitle}
            initialContent={content}
            cancelHref={reportsListUrl}
          />
        )}
      </PageBody>
    </AppShell>
  )
}
