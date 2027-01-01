import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { AddButton } from "@/components/shared/buttons"
import { ClaimDetails } from "@/components/funding/claim-details"
import { panelHref } from "@/lib/navigation/panel-url"
import { RecordList } from "@/components/shared/record-list"
import { emptyList } from "@/lib/ui/message-words"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { APPOINTMENT_STATUS_CONFIG, FUNDING_APPROVAL_STATUS_CONFIG } from "@/lib/status"
import { SectionCard } from "@/components/shared/section-card"
import { getClaimById } from "@/lib/actions/funding"
import { formatApprovalProgress } from "@/lib/funding/format"
import { formatReportType } from "@/lib/reports/snapshot"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClaimDetailPage({
  params,
}: {
  params: Promise<{ claim_id: string }>
}) {
  const { claim_id: claimId } = await params
  const claim = await getClaimById(claimId)

  if (!claim) {
    notFound()
  }

  const approvalNameById = new Map(
    claim.fundingApprovals.map((approval) => [
      approval.fundingApprovalId,
      approval.approvalTypeName ?? "Funding approval",
    ]),
  )

  return (
    <AppShell>
      <PageBody page="/funding/claims/[claim_id]">
        <PageHeader
          page="/funding/claims/[claim_id]"
          data={{ clientId: claim.clientId, claimId }}
          kicker="Claim"
          title={asTyped(`${clientNameOnScreen({ firstName: claim.clientFirstName, preferredName: claim.clientPreferredName, lastName: claim.clientLastName })}`)}
          summary={claim.claimTypeName}
        />

        <ClaimDetails claim={claim} editHref={panelHref(`/funding/claims/${claimId}`, "edit-claim", { id: claimId })} />

        <SectionCard
          title="Funding approvals"
        >
          <RecordList
            page="/funding/claims/[claim_id]"
            empty={emptyList("funding approvals linked to this claim", { yet: false })}
            columns={[
              { id: "start", label: "Start date", part: "name" },
              { id: "type", label: "Approval type", part: "fact" },
              { id: "sessions", label: "Sessions", part: "fact" },
              { id: "status", label: "Status", part: "status" },
            ]}
            items={claim.fundingApprovals.map((approval) => ({
              key: approval.fundingApprovalId,
              href: `/funding/approvals/${approval.fundingApprovalId}`,
              cells: {
                start: formatDate(approval.startDate) || "—",
                type: approval.approvalTypeName ?? "—",
                sessions: formatApprovalProgress(
                  approval.appointmentsAttended,
                  approval.appointmentsApproved,
                ),
                status: {
                  status: approval.approvalStatus,
                  statusMap: FUNDING_APPROVAL_STATUS_CONFIG,
                },
              },
            }))}
          />
          <AddButton href={panelHref(`/funding/claims/${claimId}`, "new-funding-approval", { start: { claim_id: claimId, kind: "approval" } })}>+ Add funding approval</AddButton>
        </SectionCard>

        <SectionCard title="Appointments">
          <RecordList
            page="/funding/claims/[claim_id]"
            empty={emptyList("appointments linked")}
            columns={[
              { id: "date", label: "Date", part: "name" },
              { id: "time", label: "Time", part: "name" },
              { id: "location", label: "Location", part: "fact" },
              { id: "status", label: "Status", part: "status" },
              { id: "approval", label: "Approval", part: "fact" },
            ]}
            items={claim.linkedAppointments.map((appointment) => ({
              key: appointment.appointmentId,
              href: `/appointments/${appointment.appointmentId}`,
              cells: {
                date: formatDateWithWeekday(appointment.appointmentDate),
                time: formatTime(appointment.appointmentTime),
                location: appointment.location?.trim() || "—",
                status: {
                  status: appointment.status,
                  statusMap: APPOINTMENT_STATUS_CONFIG,
                },
                approval: appointment.fundingApprovalId
                  ? (approvalNameById.get(appointment.fundingApprovalId) ?? "—")
                  : "—",
              },
            }))}
          />
        </SectionCard>

        <SectionCard title="Reporting">
          <RecordList
            page="/funding/claims/[claim_id]"
            empty={emptyList("reports")}
            columns={[
              { id: "date", label: "Date", part: "name" },
              { id: "report", label: "Report", part: "fact" },
              { id: "status", label: "Status", part: "status" },
            ]}
            items={claim.reports.map((report) => ({
              key: report.simpleReportId,
              href: `/clients/${claim.clientId}/reports/${report.simpleReportId}`,
              cells: {
                date: formatDate(report.createdAt),
                report: formatReportType(report.reportTypeName),
                status: {
                  status:
                    report.reportStatus === "finalised" ? "finalised" : "draft",
                  statusMap: DOCUMENT_STATUS_CONFIG,
                },
              },
            }))}
          />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
