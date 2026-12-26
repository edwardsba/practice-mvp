import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import {
  APPOINTMENT_STATUS_CONFIG,
  FUNDING_APPROVAL_STATUS_CONFIG,
  REPORT_STATUS_CONFIG,
} from "@/lib/status"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getClaimById } from "@/lib/actions/funding"
import {
  formatAppointmentDate,
  formatAppointmentTime,
} from "@/lib/appointments/format"
import {
  formatApprovalProgress,
  formatDisplayDate,
  formatMedicareExpiry,
  formatMedicareCardDisplay,
  isInsurerClaim,
  isMedicareClaim,
  isNdisClaim,
} from "@/lib/funding/format"
import { formatReportType } from "@/lib/reports/snapshot"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"
import { clientNameOnScreen } from "@/lib/clients/client-name"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed && trimmed !== "—" ? trimmed : <EmptyValue />
}

function shownDate(value: string | null | undefined) {
  if (!value?.trim()) return <EmptyValue />
  return formatDisplayDate(value)
}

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

  const editHref = `/funding/claims/${claimId}/edit`

  const showMedicare = isMedicareClaim(claim.claimTypeCode)
  const showInsurance = isInsurerClaim(claim.claimTypeCode)
  const showNdis = isNdisClaim(claim.claimTypeCode)
  const approvalNameById = new Map(
    claim.fundingApprovals.map((approval) => [
      approval.fundingApprovalId,
      approval.approvalTypeName ?? "Funding approval",
    ])
  )

  return (
    <AppShell>
      <PageHeader
        page="/funding/claims/[claim_id]"
        data={{ clientId: claim.clientId, claimId }}
        kicker="Claim"
        title={`${clientNameOnScreen({ firstName: claim.clientFirstName, preferredName: claim.clientPreferredName, lastName: claim.clientLastName })}`}
        summary={claim.claimTypeName}
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Overview</CardTitle>
          <CardCorner>
            <CardEditLink href={editHref} />
          </CardCorner>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine
              label="Client"
              value={
                <ValueLink href={`/clients/${claim.clientId}`}>
                  {clientNameOnScreen({ firstName: claim.clientFirstName, preferredName: claim.clientPreferredName, lastName: claim.clientLastName })}
                </ValueLink>
              }
            />
            <DetailLine label="Claim type" value={claim.claimTypeName} />
            {showMedicare ? (
              <>
                <DetailLine
                  label="Medicare card no."
                  value={shown(
                    formatMedicareCardDisplay(
                      claim.medicareCardNumber,
                      claim.medicareIrn
                    )
                  )}
                />
                <DetailLine
                  label="Expiry"
                  value={shown(formatMedicareExpiry(claim.medicareExpiry))}
                />
              </>
            ) : null}
            {showNdis ? (
              <>
                <DetailLine
                  label="NDIS number"
                  value={shown(claim.insuranceReferenceNumber)}
                />
                <DetailLine
                  label="Plan management"
                  value={
                    claim.planManagement === "plan_managed"
                      ? "Plan managed"
                      : claim.planManagement === "self_managed"
                        ? "Self-managed"
                        : <EmptyValue />
                  }
                />
                <DetailLine
                  label="Plan manager"
                  value={shown(claim.insuranceOrganisationName)}
                />
              </>
            ) : null}
            {showInsurance ? (
              <>
                <DetailLine
                  label="Insurance organisation"
                  value={shown(claim.insuranceOrganisationName)}
                />
                <DetailLine
                  label="Insurance reference no."
                  value={shown(claim.insuranceReferenceNumber)}
                />
              </>
            ) : null}
            <DetailLine label="Start date" value={shownDate(claim.startDate)} />
            <DetailLine label="End date" value={shownDate(claim.endDate)} />
          </DetailList>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Funding approvals</CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/funding/approvals/new?claimId=${claimId}`}
            >
              Add funding approval
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <RecordList
            page="/funding/claims/[claim_id]"
            empty="No funding approvals linked to this claim."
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
                start: formatDisplayDate(approval.startDate),
                type: approval.approvalTypeName ?? "—",
                sessions: formatApprovalProgress(
                  approval.appointmentsAttended,
                  approval.appointmentsApproved
                ),
                status: {
                  status: approval.approvalStatus,
                  statusMap: FUNDING_APPROVAL_STATUS_CONFIG,
                },
              },
            }))}
          />
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Appointments</CardTitle>
        </CardHeader>
        <CardContent>
          <RecordList
            page="/funding/claims/[claim_id]"
            empty="No appointments linked yet."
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
                date: formatAppointmentDate(appointment.appointmentDate),
                time: formatAppointmentTime(appointment.appointmentTime),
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reporting</CardTitle>
        </CardHeader>
        <CardContent>
          <RecordList
            page="/funding/claims/[claim_id]"
            empty="No reports yet."
            columns={[
              { id: "date", label: "Date", part: "name" },
              { id: "report", label: "Report", part: "fact" },
              { id: "status", label: "Status", part: "status" },
            ]}
            items={claim.reports.map((report) => ({
              key: report.simpleReportId,
              href: `/clients/${claim.clientId}/reports/${report.simpleReportId}`,
              cells: {
                date: formatDisplayDate(report.createdAt.toISOString().slice(0, 10)),
                report: formatReportType(report.reportTypeName),
                status: {
                  status: report.reportStatus === "finalised" ? "finalised" : "draft",
                  statusMap: REPORT_STATUS_CONFIG,
                },
              },
            }))}
          />
        </CardContent>
      </Card>
    </AppShell>
  )
}
