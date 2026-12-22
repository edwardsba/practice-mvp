import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getClaimById } from "@/lib/actions/funding"
import {
  formatAppointmentDate,
  formatAppointmentStatus,
  formatAppointmentTime,
} from "@/lib/appointments/format"
import {
  APPROVAL_STATUS_LABELS,
  formatApprovalProgress,
  formatDisplayDate,
  formatMedicareExpiry,
  formatMedicareCardDisplay,
  isInsurerClaim,
  isMedicareClaim,
  isNdisClaim,
} from "@/lib/funding/format"
import { formatReportType } from "@/lib/reports/snapshot"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"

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
      <div className="mb-6">
        <BackButton
          page="/funding/claims/[claim_id]"
          data={{ clientId: claim.clientId, claimId }}
        />
      </div>
      <EntityPageHeader
        kicker="Claim"
        name={`${claim.clientFirstName} ${claim.clientLastName}`}
        subheading={claim.claimTypeName}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href={editHref}>Edit</Link>
          </Button>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine
              label="Client"
              value={
                <ValueLink href={`/clients/${claim.clientId}`}>
                  {claim.clientLastName}, {claim.clientFirstName}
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
              Add Funding Approval
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Start date</TableHead>
                  <TableHead>Approval type</TableHead>
                  <TableHead>Sessions</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claim.fundingApprovals.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No funding approvals linked to this claim.
                    </TableCell>
                  </TableRow>
                ) : (
                  claim.fundingApprovals.map((approval) => (
                    <TableRow key={approval.fundingApprovalId}>
                      <TableCell>
                        <Link
                          href={`/funding/approvals/${approval.fundingApprovalId}`}
                          className="text-primary hover:underline"
                        >
                          {formatDisplayDate(approval.startDate)}
                        </Link>
                      </TableCell>
                      <TableCell>{approval.approvalTypeName ?? "—"}</TableCell>
                      <TableCell>
                        {formatApprovalProgress(
                          approval.appointmentsAttended,
                          approval.appointmentsApproved
                        )}
                      </TableCell>
                      <TableCell>
                        {APPROVAL_STATUS_LABELS[
                          approval.approvalStatus as keyof typeof APPROVAL_STATUS_LABELS
                        ] ?? approval.approvalStatus}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Appointments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Approval</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claim.linkedAppointments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No appointments linked yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  claim.linkedAppointments.map((appointment) => (
                    <TableRow key={appointment.appointmentId}>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="text-primary hover:underline"
                        >
                          {formatAppointmentDate(appointment.appointmentDate)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {formatAppointmentTime(appointment.appointmentTime)}
                      </TableCell>
                      <TableCell>{appointment.location?.trim() || "—"}</TableCell>
                      <TableCell>
                        {formatAppointmentStatus(appointment.status)}
                      </TableCell>
                      <TableCell>
                        {appointment.fundingApprovalId ? (
                          <Link
                            href={`/funding/approvals/${appointment.fundingApprovalId}`}
                            className="text-primary hover:underline"
                          >
                            {approvalNameById.get(appointment.fundingApprovalId) ??
                              "View"}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reporting</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Report</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>PDF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claim.reports.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No reports yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  claim.reports.map((report) => (
                    <TableRow key={report.simpleReportId}>
                      <TableCell>
                        {formatDisplayDate(
                          report.createdAt.toISOString().slice(0, 10)
                        )}
                      </TableCell>
                      <TableCell>{formatReportType(report.reportTypeName)}</TableCell>
                      <TableCell>{report.reportStatus}</TableCell>
                      <TableCell>
                        <Link
                          href={`/clients/${claim.clientId}/reports/${report.simpleReportId}`}
                          className="text-primary hover:underline"
                        >
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}
