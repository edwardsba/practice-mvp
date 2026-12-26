import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { SectionCard } from "@/components/shared/section-card"
import { psqListStatus } from "@/lib/session-notes/format"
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
import { clientNameOnScreen } from "@/lib/clients/client-name"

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
  endDate: string | null,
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
    approval.appointmentsApproved,
  )
  const progressPercent =
    approval.appointmentsApproved && approval.appointmentsApproved > 0
      ? Math.min(
          100,
          (approval.appointmentsAttended / approval.appointmentsApproved) * 100,
        )
      : 0

  const showMedicare = isMedicareClaim(approval.claimTypeCode)
  const showInsurance = isInsurerClaim(approval.claimTypeCode)

  const reportingRequirements = await getReportingRequirementsForApproval(
    approval.fundingApprovalId,
    approval.fundingApprovalTypeId,
    approval.appointmentsAttended,
  )
  const reportingOverallStatus = await getReportingOverallStatusForApproval(
    approval.fundingApprovalId,
    approval.fundingApprovalTypeId,
    approval.appointmentsAttended,
  )

  const expiryPercent = computeExpiryPercent(
    approval.startDate,
    approval.endDate,
  )

  return (
    <AppShell>
      <PageBody page="/funding/approvals/[approval_id]">
        <PageHeader
          page="/funding/approvals/[approval_id]"
          data={{
            clientId: approval.clientId,
            approvalId,
            claimId: approval.claimId ?? undefined,
          }}
          kicker="Funding approval"
          title={`${clientNameOnScreen({ firstName: approval.clientFirstName, preferredName: approval.clientPreferredName, lastName: approval.clientLastName })}`}
          summary={approval.approvalTypeName ?? undefined}
          badge={
            <StatusBadge
              status={approval.approvalStatus}
              statusMap={FUNDING_APPROVAL_STATUS_CONFIG}
            />
          }
        />

        <SectionCard title="Status">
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
                <div className="h-2 overflow-hidden rounded-full bg-muted">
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
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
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
        </SectionCard>

        <SectionCard
          title="Approval details"
          corner={
            <CardCorner>
              <CardEditLink href={editHref} />
            </CardCorner>
          }
        >
          <DetailList>
            <DetailLine
              label="Client"
              value={
                <ValueLink href={`/clients/${approval.clientId}`}>
                  {clientNameOnScreen({
                    firstName: approval.clientFirstName,
                    preferredName: approval.clientPreferredName,
                    lastName: approval.clientLastName,
                  })}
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
                approval.referrerFirstName ? (
                  `${approval.referrerLastName}, ${approval.referrerFirstName}${
                    approval.referrerOrganisationName
                      ? ` — ${approval.referrerOrganisationName}`
                      : ""
                  }`
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Start date"
              value={shownDate(approval.startDate)}
            />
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
        </SectionCard>

        <SectionCard title="Claim details">
          <DetailList>
            <DetailLine
              label="Claim type"
              value={shown(approval.claimTypeName)}
            />
            {showMedicare ? (
              <DetailLine
                label="Medicare card no."
                value={shown(
                  formatMedicareCardDisplay(
                    approval.medicareCardNumber,
                    approval.medicareIrn,
                  ),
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
        </SectionCard>

        <SectionCard title="Appointments">
          <RecordList
            page="/funding/approvals/[approval_id]"
            empty="No linked appointments."
            columns={[
              { id: "no", label: "No.", part: "name" },
              { id: "date", label: "Date", part: "fact" },
              { id: "time", label: "Time", part: "fact" },
              { id: "status", label: "Status", part: "status" },
              { id: "psq", label: "PSQ", part: "second-status" },
              { id: "note", label: "Session Note", part: "second-status" },
            ]}
            items={approval.linkedAppointments.map((appointment, index) => ({
              key: appointment.appointmentId,
              href: `/appointments/${appointment.appointmentId}`,
              cells: {
                no: String(index + 1),
                date: formatAppointmentDate(appointment.appointmentDate),
                time: formatAppointmentTime(appointment.appointmentTime),
                status: {
                  status: appointment.status,
                  statusMap: APPOINTMENT_STATUS_CONFIG,
                },
                psq: psqListStatus(
                  appointment.preSessionBatterySentAt,
                  appointment.psqBatteryStatus,
                ),
                note: appointment.sessionNoteStatus
                  ? {
                      status: appointment.sessionNoteStatus,
                      statusMap: SESSION_NOTE_STATUS_CONFIG,
                    }
                  : null,
              },
            }))}
          />
        </SectionCard>

        <SectionCard title="Reporting">
          <RecordList
            page="/funding/approvals/[approval_id]"
            empty="No reporting requirements configured for this approval type."
            columns={[
              { id: "session", label: "Session", part: "name" },
              { id: "type", label: "Report Type", part: "fact" },
              {
                id: "requirement",
                label: "Requirement Status",
                part: "status",
              },
              { id: "report", label: "Report Status", part: "second-status" },
              { id: "action", label: "Linked Report", part: "action" },
            ]}
            items={approval.typeReports.map((requirement) => {
              const requirementStatus = reportingRequirements.find(
                (row) =>
                  row.appointmentNumber === requirement.appointmentNumber,
              )
              const linked = approval.reportLinks.find(
                (link) =>
                  link.appointmentNumber === requirement.appointmentNumber &&
                  link.simpleReportId,
              )
              return {
                key: requirement.reportRequirementId,
                href: linked?.simpleReportId
                  ? `/clients/${approval.clientId}/reports/${linked.simpleReportId}`
                  : undefined,
                cells: {
                  session: requirement.appointmentNumber,
                  type: requirement.reportType,
                  requirement: requirementStatus
                    ? {
                        status: requirementStatus.status,
                        statusMap: REPORTING_REQUIREMENT_STATUS_CONFIG,
                      }
                    : null,
                  report: linked?.reportStatus
                    ? {
                        status: linked.reportStatus,
                        statusMap: REPORT_STATUS_CONFIG,
                      }
                    : null,
                  action: linked?.simpleReportId ? null : (
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/clients/${approval.clientId}/reports/new?fundingApprovalId=${approval.fundingApprovalId}&reportRequirementId=${requirement.reportRequirementId}`}
                      >
                        Create report
                      </Link>
                    </Button>
                  ),
                },
              }
            })}
          />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
