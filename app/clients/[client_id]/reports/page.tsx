import { REPORT_WORDS } from "@/lib/reports/sections"
import { notFound } from "next/navigation"
import { and, eq, ne } from "drizzle-orm"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { emptyList } from "@/lib/ui/message-words"
import {
  clients,
  fundingApprovals,
  fundingApprovalTypes,
  reportTypes,
  sageSrDiagnosticReports,
  simpleReports,
} from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { formatReportType } from "@/lib/reports/snapshot"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { asTyped } from "@/lib/ui/title-words"

/**
 * One row of the merged reports list, regardless of which table it actually comes
 * from. simple_reports and sage_sr_diagnostic_reports are deliberately separate
 * tables (see db/schema/19-sage-sr-diagnostic-reports.ts's docstring), but the
 * practitioner just sees "this client's reports" as one list, so the two are fetched
 * separately and merged here rather than forcing a UNION or a shared schema on them.
 */
type ClientReportRow = {
  id: string
  kind: "simple" | "sage_sr"
  reportTypeLabel: string
  reportStatus: string
  reportDate: string | null
  createdAt: Date
  fundingApprovalLabel: string
}

export default async function ClientReportsPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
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

  const simpleReportRows = await db
    .select({
      simpleReportId: simpleReports.simpleReportId,
      reportTypeName: reportTypes.name,
      reportStatus: simpleReports.reportStatus,
      reportDate: simpleReports.reportDate,
      createdAt: simpleReports.createdAt,
      fundingApprovalTypeName: fundingApprovalTypes.name,
      fundingApprovalStartDate: fundingApprovals.startDate,
    })
    .from(simpleReports)
    .leftJoin(
      reportTypes,
      eq(simpleReports.reportTypeId, reportTypes.reportTypeId),
    )
    .leftJoin(
      fundingApprovals,
      eq(simpleReports.fundingApprovalId, fundingApprovals.fundingApprovalId),
    )
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId,
      ),
    )
    .where(
      and(
        eq(simpleReports.clientId, clientId),
        eq(simpleReports.practiceId, context.practiceId),
        eq(simpleReports.isCurrentVersion, true),
        ne(simpleReports.reportStatus, "deleted"),
      ),
    )

  const sageSrReportRows = await db
    .select({
      sageSrDiagnosticReportId:
        sageSrDiagnosticReports.sageSrDiagnosticReportId,
      reportStatus: sageSrDiagnosticReports.reportStatus,
      reportDate: sageSrDiagnosticReports.reportDate,
      createdAt: sageSrDiagnosticReports.createdAt,
    })
    .from(sageSrDiagnosticReports)
    .where(
      and(
        eq(sageSrDiagnosticReports.clientId, clientId),
        eq(sageSrDiagnosticReports.practiceId, context.practiceId),
        eq(sageSrDiagnosticReports.isCurrentVersion, true),
        ne(sageSrDiagnosticReports.reportStatus, "deleted"),
      ),
    )

  const reports: ClientReportRow[] = [
    ...simpleReportRows.map((row): ClientReportRow => {
      const fundingApprovalLabel = row.fundingApprovalTypeName
        ? `${row.fundingApprovalTypeName} - ${
            row.fundingApprovalStartDate
              ? formatDate(row.fundingApprovalStartDate)
              : "—"
          }`
        : "—"
      return {
        id: row.simpleReportId,
        kind: "simple",
        reportTypeLabel: formatReportType(row.reportTypeName),
        reportStatus: row.reportStatus,
        reportDate: row.reportDate,
        createdAt: row.createdAt,
        fundingApprovalLabel,
      }
    }),
    ...sageSrReportRows.map(
      (row): ClientReportRow => ({
        id: row.sageSrDiagnosticReportId,
        kind: "sage_sr",
        reportTypeLabel: REPORT_TEMPLATE_LABELS.sage_sr_diagnostic,
        reportStatus: row.reportStatus,
        reportDate: row.reportDate,
        createdAt: row.createdAt,
        fundingApprovalLabel: "—",
      }),
    ),
  ].sort((a, b) => {
    // Mirrors the previous single-query orderBy(desc(reportDate), desc(createdAt)) —
    // done in JS now that two tables are merged. Null reportDate sorts last.
    if (a.reportDate !== b.reportDate) {
      if (!a.reportDate) return 1
      if (!b.reportDate) return -1
      return a.reportDate < b.reportDate ? 1 : -1
    }
    return b.createdAt.getTime() - a.createdAt.getTime()
  })

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const reportsListUrl = `/clients/${clientId}/reports`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/reports">
        <PageHeader
          page="/clients/[client_id]/reports"
          data={{ clientId, clientName }}
          kicker="Reports"
          title={asTyped(clientName)}
          summary={`${reports.length} report${reports.length === 1 ? "" : "s"}`}
          action={
            <ButtonRow main={<Button kind="main" href={`/clients/${clientId}/reports/new`}>+ Add report</Button>} />
          }
        />

        <RecordList
          page="/clients/[client_id]/reports"
          empty={emptyList("reports")}
          columns={[
            { id: "date", label: REPORT_WORDS.reportDate, part: "name" },
            { id: "type", label: "Type", part: "fact" },
            { id: "status", label: "Status", part: "status" },
            { id: "funding", label: "Funding approval", part: "hidden" },
          ]}
          items={reports.map((report) => {
            const reportPath =
              report.kind === "sage_sr"
                ? `/clients/${clientId}/reports/sage-sr/${report.id}`
                : `/clients/${clientId}/reports/${report.id}`
            return {
              key: `${report.kind}-${report.id}`,
              href: reportPath,
              cells: {
                date: report.reportDate
                  ? formatDate(report.reportDate)
                  : "—",
                type: report.reportTypeLabel,
                status: {
                  status:
                    report.reportStatus === "finalised" ? "finalised" : "draft",
                  statusMap: DOCUMENT_STATUS_CONFIG,
                },
                funding: report.fundingApprovalLabel,
              },
            }
          })}
        />
      </PageBody>
    </AppShell>
  )
}
