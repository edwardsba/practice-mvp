import { REPORT_WORDS } from "@/lib/reports/sections"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { requirePractitionerContext } from "@/lib/auth"
import { loadReportsForPractice } from "@/lib/reports/load"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { emptyList } from "@/lib/ui/message-words"
import { formatDate } from "@/lib/dates/format"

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
            { id: "date", label: REPORT_WORDS.reportDate, part: "fact" },
            { id: "type", label: "Type", part: "fact" },
            { id: "status", label: "Status", part: "status" },
            { id: "funding", label: "Funding approval", part: "hidden" },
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
