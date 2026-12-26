import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { requirePractitionerContext } from "@/lib/auth"
import { formatDisplayDate } from "@/lib/funding/format"
import { loadReportsForPractice } from "@/lib/reports/load"
import { REPORT_STATUS_CONFIG } from "@/lib/status"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { emptyList } from "@/lib/ui/message-words"

export default async function AllReportsPage() {
  const context = await requirePractitionerContext()
  const reports = await loadReportsForPractice(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/reports">
        <PageHeader page="/reports" title="Reports" />

        <RecordList
          page="/reports"
          empty={emptyList("reports")}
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
                client: clientNameOnScreen({
                  firstName: report.clientFirstName,
                  preferredName: report.clientPreferredName,
                  lastName: report.clientLastName,
                }),
                date: report.reportDate
                  ? formatDisplayDate(report.reportDate)
                  : "—",
                type: report.reportTypeLabel,
                status: {
                  status:
                    report.reportStatus === "finalised" ? "finalised" : "draft",
                  statusMap: REPORT_STATUS_CONFIG,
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
