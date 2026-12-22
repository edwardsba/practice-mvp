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
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"
import { getFundingApprovalById } from "@/lib/actions/funding"
import {
  getReportingOverallStatusForApproval,
  getReportingRequirementsForApproval,
} from "@/lib/funding/reporting-requirements"
import {
  formatApprovalProgress,
  formatDisplayDate,
  formatMedicareCardDisplay,
  isInsurerClaim,
  isMedicareClaim,
} from "@/lib/funding/format"
import {
  REPORTING_REQUIREMENT_STATUS_CONFIG,
  REPORTING_OVERALL_STATUS_CONFIG,
} from "@/lib/funding/reporting-status"
import {
  FUNDING_APPROVAL_STATUS_CONFIG,
  APPOINTMENT_STATUS_CONFIG,
  REPORT_STATUS_CONFIG,
  SESSION_NOTE_STATUS_CONFIG,
} from "@/lib/status"
import {
  formatAppointmentDate,
  formatAppointmentTime,
} from "@/lib/appointments/format"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed && trimmed !== "—" ? trimmed : <EmptyValue />
}

function shownDate(value: string | null | undefined) {
  if (!value?.trim()) return <EmptyValue />
  return formatDisplayDate(value)
}

function computeExpiryPercent(
  startDate: string | null,
  endDate: string | null
): number | null {
  if (!startDate || !endDate) return null
  const start = new Date(startDate + "T00:00:00").getTime()
  const end = new Date(endDate + "T00:00:00").getTime()
  const total = end - start
  if (total <= 0) return null
  return Math.min(100, Math.max(0, ((Date.now() - start) / total) * 100))
}

export default async function FundingApprovalDetailPage({
  params,
}: {
  params: Promise<{ approval_id: string }>
}) {
  const { approval_id: approvalId } = await params
  const approval = await getFundingApprovalById(approvalId)

  if (!approval) {
    notFound()
  }

  const editHref = `/funding/approvals/${approvalId}/edit`

  const progress = formatApprovalProgress(
    approval.appointmentsAttended,
    approval.appointmentsApproved
  )
  const progressPercent =
    approval.appointmentsApproved && approval.appointmentsApproved > 0
      ? Math.min(
          100,
          (approval.appointmentsAttended / approval.appointmentsApproved) * 100
        )
      : 0

  const showMedicare = isMedicareClaim(approval.claimTypeCode)
  const showInsurance = isInsurerClaim(approval.claimTypeCode)

  const reportingRequirements = await getReportingRequirementsForApproval(
    approval.fundingApprovalId,
    approval.fundingApprovalTypeId,
    approval.appointmentsAttended
  )
  const reportingOverallStatus = await getReportingOverallStatusForApproval(
    approval.fundingApprovalId,
    approval.fundingApprovalTypeId,
    approval.appointmentsAttended
  )

  const expiryPercent = computeExpiryPercent(
    approval.startDate,
    approval.endDate
  )

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/funding/approvals/[approval_id]"
          data={{
            clientId: approval.clientId,
            approvalId,
            claimId: approval.claimId ?? undefined,
          }}
        />
      </div>
      <EntityPageHeader
        kicker="Funding approval"
        name={`${approval.clientFirstName} ${approval.clientLastName}`}
        subheading={approval.approvalTypeName ?? undefined}
        badge={
          <StatusBadge
            status={approval.approvalStatus}
            statusMap={FUNDING_APPROVAL_STATUS_CONFIG}
          />
        }
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href={editHref}>Edit</Link>
          </Button>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine
              label="Reporting status"
              value={
                reportingOverallStatus ? (
                  <StatusBadge
                    status={reportingOverallStatus}
                    statusMap={REPORTING_OVERALL_STATUS_CONFIG}
                  />
                ) : (
                  "No requirements"
                )
              }
            />
            <DetailLine
              label={`Appointment progress (${progress})`}
              value={
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              }
            />
            <DetailLine
              label={
                approval.startDate && approval.endDate
                  ? `Expiry (${formatDisplayDate(approval.startDate)} – ${formatDisplayDate(approval.endDate)})`
                  : "Expiry"
              }
              value={
                expiryPercent !== null ? (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${expiryPercent}%` }}
                    />
                  </div>
                ) : (
                  "No end date set"
                )
              }
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Approval details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine
              label="Client"
              value={
                <ValueLink href={`/clients/${approval.clientId}`}>
                  {approval.clientLastName}, {approval.clientFirstName}
                </ValueLink>
              }
            />
            <DetailLine
              label="Funding approval type"
              value={shown(approval.approvalTypeName)}
            />
            <DetailLine
              label="Referrer"
              value={
                approval.referrerFirstName
                  ? `${approval.referrerLastName}, ${approval.referrerFirstName}${
                      approval.referrerOrganisationName
                        ? ` — ${approval.referrerOrganisationName}`
                        : ""
                    }`
                  : <EmptyValue />
              }
            />
            <DetailLine label="Start date" value={shownDate(approval.startDate)} />
            <DetailLine label="End date" value={shownDate(approval.endDate)} />
            <DetailLine
              label="Appointments approved"
              value={
                approval.appointmentsApproved != null ? (
                  approval.appointmentsApproved
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Appointments attended"
              value={approval.appointmentsAttended}
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Claim details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Claim type" value={shown(approval.claimTypeName)} />
            {showMedicare ? (
              <DetailLine
                label="Medicare card no."
                value={shown(
                  formatMedicareCardDisplay(
                    approval.medicareCardNumber,
                    approval.medicareIrn
                  )
                )}
              />
            ) : null}
            {showInsurance ? (
              <>
                <DetailLine
                  label="Insurance organisation"
                  value={shown(approval.insuranceOrganisationName)}
                />
                <DetailLine
                  label="Insurance reference no."
                  value={shown(approval.insuranceReferenceNumber)}
                />
              </>
            ) : null}
          </DetailList>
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
                  <TableHead>No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>PSQ</TableHead>
                  <TableHead>Session Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approval.linkedAppointments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No linked appointments.
                    </TableCell>
                  </TableRow>
                ) : (
                  approval.linkedAppointments.map((appointment, index) => (
                    <TableRow
                      key={appointment.appointmentId}
                      className="cursor-pointer hover:bg-muted/50"
                    >
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          {index + 1}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          {formatAppointmentDate(appointment.appointmentDate)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          {formatAppointmentTime(appointment.appointmentTime)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          <StatusBadge
                            status={appointment.status}
                            statusMap={APPOINTMENT_STATUS_CONFIG}
                          />
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          <PsqStatusBadge
                            sentAt={appointment.preSessionBatterySentAt}
                            psqBatteryStatus={appointment.psqBatteryStatus}
                          />
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/appointments/${appointment.appointmentId}`}
                          className="block"
                        >
                          {appointment.sessionNoteStatus ? (
                            <StatusBadge
                              status={appointment.sessionNoteStatus}
                              statusMap={SESSION_NOTE_STATUS_CONFIG}
                            />
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              —
                            </span>
                          )}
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

      <Card>
        <CardHeader>
          <CardTitle>Reporting</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session</TableHead>
                  <TableHead>Report Type</TableHead>
                  <TableHead>Requirement Status</TableHead>
                  <TableHead>Report Status</TableHead>
                  <TableHead>Linked Report</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approval.typeReports.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No reporting requirements configured for this approval type.
                    </TableCell>
                  </TableRow>
                ) : (
                  approval.typeReports.map((requirement) => {
                    const requirementStatus = reportingRequirements.find(
                      (row) =>
                        row.appointmentNumber === requirement.appointmentNumber
                    )
                    const linked = approval.reportLinks.find(
                      (link) =>
                        link.appointmentNumber === requirement.appointmentNumber &&
                        link.simpleReportId
                    )
                    return (
                      <TableRow key={requirement.reportRequirementId}>
                        <TableCell>{requirement.appointmentNumber}</TableCell>
                        <TableCell>{requirement.reportType}</TableCell>
                        <TableCell>
                          {requirementStatus ? (
                            <StatusBadge
                              status={requirementStatus.status}
                              statusMap={REPORTING_REQUIREMENT_STATUS_CONFIG}
                            />
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          {linked?.reportStatus ? (
                            <StatusBadge
                              status={linked.reportStatus}
                              statusMap={REPORT_STATUS_CONFIG}
                            />
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {linked?.simpleReportId ? (
                            <Link
                              href={`/clients/${approval.clientId}/reports/${linked.simpleReportId}`}
                              className="text-primary hover:underline"
                            >
                              View
                            </Link>
                          ) : (
                            <Button variant="outline" size="sm" asChild>
                              <Link
                                href={`/clients/${approval.clientId}/reports/new?fundingApprovalId=${approval.fundingApprovalId}&reportRequirementId=${requirement.reportRequirementId}`}
                              >
                                Create report
                              </Link>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}
