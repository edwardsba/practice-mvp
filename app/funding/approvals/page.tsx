import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { getFundingApprovals } from "@/lib/actions/funding"
import { formatApprovalProgress, formatDisplayDate } from "@/lib/funding/format"
import { REPORTING_OVERALL_STATUS_CONFIG } from "@/lib/funding/reporting-status"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"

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
            { id: "progress", label: "Progress", part: "fact" },
          ]}
          items={approvals.map((approval) => ({
            key: approval.fundingApprovalId,
            href: `/funding/approvals/${approval.fundingApprovalId}`,
            cells: {
              client: `${clientNameOnScreen({ firstName: approval.clientFirstName, preferredName: approval.clientPreferredName, lastName: approval.clientLastName })}`,
              type: approval.approvalTypeName ?? "—",
              start: formatDisplayDate(approval.startDate),
              end: formatDisplayDate(approval.endDate),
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
