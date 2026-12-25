import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { StatusBadge } from "@/components/ui/status-badge"
import { formatClientNameLastFirst } from "@/lib/appointments/format"
import { requirePractitionerContext } from "@/lib/auth"
import { formatDisplayDate } from "@/lib/funding/format"
import { loadReportsForPractice } from "@/lib/reports/load"
import { REPORT_STATUS_CONFIG } from "@/lib/status"

export default async function AllReportsPage() {
  const context = await requirePractitionerContext()
  const reports = await loadReportsForPractice(context.practiceId)

  return (
    <AppShell>
      <PageHeader
        page="/reports"
        title="Reports"
      />

      <RecordList
        page="/reports"
        empty="No reports yet."
        columns={[
          { id: "client", label: "Client", part: "name" },
          { id: "date", label: "Report date", part: "fact" },
          { id: "type", label: "Type", part: "fact" },
          { id: "status", label: "Status", part: "status" },
          { id: "funding", label: "Funding Approval", part: "hidden" },
        ]}
        items={reports.map((report) => {
          const href =
            report.kind === "sage_sr"
              ? `/clients/${report.clientId}/reports/sage-sr/${report.id}`
              : `/clients/${report.clientId}/reports/${report.id}`
          return {
            key: `${report.kind}-${report.id}`,
            href,
            cells: {
              client: formatClientNameLastFirst(
                report.clientFirstName,
                report.clientLastName
              ),
              date: report.reportDate ? formatDisplayDate(report.reportDate) : "—",
              type: report.reportTypeLabel,
              status: (
                <StatusBadge
                  status={report.reportStatus === "finalised" ? "finalised" : "draft"}
                  statusMap={REPORT_STATUS_CONFIG}
                />
              ),
              funding: report.fundingApprovalLabel,
            },
          }
        })}
      />
    </AppShell>
  )
}
