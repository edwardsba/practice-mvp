import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { StatusBadge } from "@/components/ui/status-badge"
import { Button } from "@/components/ui/button"
import { getFundingApprovals } from "@/lib/actions/funding"
import { formatApprovalProgress, formatDisplayDate } from "@/lib/funding/format"
import { REPORTING_OVERALL_STATUS_CONFIG } from "@/lib/funding/reporting-status"
import { requirePractitionerContext } from "@/lib/auth"

export default async function FundingApprovalsPage() {
  const context = await requirePractitionerContext()
  const approvals = await getFundingApprovals(context.practiceId)

  return (
    <AppShell>
      <PageHeader
        page="/funding/approvals"
        title="Funding approvals"
        action={
          <Button asChild>
            <Link href="/funding/approvals/new">Add funding approval</Link>
          </Button>
        }
      />

      <RecordList
        page="/funding/approvals"
        empty="No funding approvals yet."
        columns={[
          { id: "client", label: "Client", part: "name" },
          { id: "type", label: "Approval type", part: "fact" },
          { id: "start", label: "Start date", part: "hidden" },
          { id: "end", label: "End date", part: "hidden" },
          { id: "reporting", label: "Reporting", part: "second-status" },
          { id: "progress", label: "Progress", part: "fact", labelled: true },
        ]}
        items={approvals.map((approval) => ({
          key: approval.fundingApprovalId,
          href: `/funding/approvals/${approval.fundingApprovalId}`,
          cells: {
            client: `${approval.clientLastName}, ${approval.clientFirstName}`,
            type: approval.approvalTypeName ?? "—",
            start: formatDisplayDate(approval.startDate),
            end: formatDisplayDate(approval.endDate),
            reporting: approval.reportingOverallStatus ? (
              <StatusBadge
                status={approval.reportingOverallStatus}
                statusMap={REPORTING_OVERALL_STATUS_CONFIG}
              />
            ) : (
              "—"
            ),
            progress: formatApprovalProgress(
              approval.appointmentsAttended,
              approval.appointmentsApproved
            ),
          },
        }))}
      />
    </AppShell>
  )
}
