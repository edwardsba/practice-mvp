import { and, eq } from "drizzle-orm"
import { notFound } from "next/navigation"

import { SageSrDiagnosticReportEditor } from "@/app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor"
import { deleteSageDiagnosticReport } from "@/app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { SageSrDiagnosticReportContentView } from "@/components/report/sage-sr-diagnostic-report-content-view"

import {
  DocumentBadge,
  DocumentCorner,
  DocumentNotices,
  DocumentSentLine,
  PreviousVersions,
} from "@/components/shared/document"
import { SectionCard } from "@/components/shared/section-card"
import { clients, sageSrDiagnosticReports } from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { loadDocumentPage } from "@/lib/documents/documents"
import { isWriting } from "@/lib/documents/kinds"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { resolveSageSrDiagnosticReportContent } from "@/lib/reports/generate-sage-sr-diagnostic-pdf"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"
import { documentPaperClass } from "@/lib/ui/status-colours"

import "@/components/report/report-print.css"
import { clientNameOnRecord, clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"

/**
 * A SAGE-SR report, written on the page it's read on. Edit opens a finalised one to
 * write, and saving starts its next version (DP-11).
 */
export default async function SavedSageSrDiagnosticReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string; report_id: string }>
  searchParams: Promise<{ edit?: string }>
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
      reportDate: sageSrDiagnosticReports.reportDate,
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

  const page = await loadDocumentPage("sage_sr_report", reportId, context.practiceId)
  if (!page) {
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
  const writing = isWriting(page, (await searchParams).edit)
  const reportsListUrl = `/clients/${clientId}/reports`

  const emailContext = !writing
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
            badge={<DocumentBadge page={page} />}
          />
        </div>

        <DocumentNotices page={page} writing={writing} />

        <SectionCard
          title="Status"
          screenOnly
          corner={
            !writing ? (
              <DocumentCorner
                page={page}
                send={{
                  kind: "report",
                  reportId,
                  defaultTo: "",
                  addressOptions: [],
                  sendEndpoint: `/api/sage-sr-diagnostic-reports/${reportId}/send-email`,
                  templateVariables: {
                    recipient_name: "Colleague",
                    client_name: clientNameOnRecord(client),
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
            <DetailLine label="Report" value={page.summary} />
            <DocumentSentLine page={page} />
          </DetailList>
        </SectionCard>

        {!writing ? (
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
            page={page}
            title={reportTitle}
            initialContent={content}
            cancelHref={reportsListUrl}
          />
        )}

        <PreviousVersions
          page="/clients/[client_id]/reports/sage-sr/[report_id]"
          kind="sage_sr_report"
          clientId={clientId}
          versions={page.otherVersions}
        />

        {page.status === "draft" ? (
          <EntityDeleteSection
            kind="sage_sr_report"
            id={reportId}
            deleteAction={deleteSageDiagnosticReport.bind(null, reportId, context.practiceId)}
          />
        ) : null}
      </PageBody>
    </AppShell>
  )
}
