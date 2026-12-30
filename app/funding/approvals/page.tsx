
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getFundingApprovals } from "@/lib/actions/funding"
import { formatApprovalProgress } from "@/lib/funding/format"
import { REPORTING_OVERALL_STATUS_CONFIG } from "@/lib/funding/reporting-status"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { emptyList } from "@/lib/ui/message-words"
import { formatDate } from "@/lib/dates/format"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function FundingApprovalsPage() {
  const context = await requirePractitionerContext()
  const approvals = await getFundingApprovals(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/funding/approvals">
        <PageHeader
          page="/funding/approvals"
          title="Funding approvals"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/funding/approvals", "new-funding-approval")}>+ Add funding approval</Button>} />
          }
        />

        <RecordList
          page="/funding/approvals"
          empty={emptyList("funding approvals")}
          columns={[
            { id: "client", label: "Client", part: "name" },
            { id: "type", label: "Approval type", part: "fact" },
            { id: "start", label: "Start date", part: "hidden" },
            { id: "end", label: "End date", part: "hidden" },
            { id: "reporting", label: "Reporting", part: "second-status" },
            { id: "progress", label: "Progress", part: "fact" },
          ]}
          items={approvals.map((approval) => ({
            key: approval.fundingApprovalId,
            href: `/funding/approvals/${approval.fundingApprovalId}`,
            cells: {
              client: `${clientNameOnScreen({ firstName: approval.clientFirstName, preferredName: approval.clientPreferredName, lastName: approval.clientLastName })}`,
              type: approval.approvalTypeName ?? "—",
              start: formatDate(approval.startDate) || "—",
              end: formatDate(approval.endDate) || "—",
              reporting: approval.reportingOverallStatus
                ? {
                    status: approval.reportingOverallStatus,
                    statusMap: REPORTING_OVERALL_STATUS_CONFIG,
                  }
                : null,
              progress: formatApprovalProgress(
                approval.appointmentsAttended,
                approval.appointmentsApproved,
              ),
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
