import { and, eq } from "drizzle-orm"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ReportActionsToolbar } from "@/components/report/report-actions-toolbar"
import { SavedReportView } from "@/app/clients/[client_id]/reports/[report_id]/saved-report-view"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  clients,
  fundingApprovalTypeReports,
  fundingApprovalTypes,
  fundingApprovals,
  simpleReports,
} from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { parseReportSnapshot } from "@/lib/reports/snapshot"
import { parseLetterBodyJson } from "@/lib/reports/letter-body-types"
import { getReferrerEmailOptions } from "@/lib/reports/referrer-contact"
import { loadReportVersionHistory } from "@/lib/reports/version-history"
import { REPORT_STATUS_CONFIG } from "@/lib/status"

import "@/components/report/report-print.css"

export default async function SavedReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string; report_id: string }>
  searchParams: Promise<{ openSend?: string }>
}) {
  const { client_id: clientId, report_id: reportId } = await params
  const { openSend } = await searchParams
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      email: clients.email,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const [report] = await db
    .select({
      simpleReportId: simpleReports.simpleReportId,
      reportStatus: simpleReports.reportStatus,
      versionNumber: simpleReports.versionNumber,
      isCurrentVersion: simpleReports.isCurrentVersion,
      valuesSnapshotJson: simpleReports.valuesSnapshotJson,
      letterBodyJson: simpleReports.letterBodyJson,
      fundingApprovalId: simpleReports.fundingApprovalId,
      reportRequirementId: simpleReports.reportRequirementId,
      recipientType: simpleReports.recipientType,
    })
    .from(simpleReports)
    .where(
      and(
        eq(simpleReports.simpleReportId, reportId),
        eq(simpleReports.clientId, clientId),
        eq(simpleReports.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!report) {
    notFound()
  }

  const snapshot = parseReportSnapshot(report.valuesSnapshotJson)
  if (!snapshot) {
    notFound()
  }

  const letterBodyJson = parseLetterBodyJson(report.letterBodyJson)
  const displaySnapshot = letterBodyJson
    ? { ...snapshot, letterBodyJson }
    : snapshot
  const useLegacyProgressBody = !letterBodyJson

  let fundingApproval: {
    approvalTypeName: string
    startDate: string | null
  } | null = null

  if (report.fundingApprovalId) {
    const [fa] = await db
      .select({
        approvalTypeName: fundingApprovalTypes.name,
        startDate: fundingApprovals.startDate,
      })
      .from(fundingApprovals)
      .leftJoin(
        fundingApprovalTypes,
        eq(
          fundingApprovals.fundingApprovalTypeId,
          fundingApprovalTypes.fundingApprovalTypeId
        )
      )
      .where(
        and(
          eq(fundingApprovals.fundingApprovalId, report.fundingApprovalId),
          eq(fundingApprovals.practiceId, context.practiceId)
        )
      )
      .limit(1)

    if (fa) {
      fundingApproval = {
        approvalTypeName: fa.approvalTypeName ?? "Funding approval",
        startDate: fa.startDate,
      }
    }
  }

  let reportingRequirement: {
    appointmentNumber: number
    reportType: string
  } | null = null

  if (report.reportRequirementId) {
    const [req] = await db
      .select({
        appointmentNumber: fundingApprovalTypeReports.appointmentNumber,
        reportType: fundingApprovalTypeReports.reportType,
      })
      .from(fundingApprovalTypeReports)
      .where(
        eq(
          fundingApprovalTypeReports.reportRequirementId,
          report.reportRequirementId
        )
      )
      .limit(1)

    if (req) {
      reportingRequirement = req
    }
  }

  const versions = await loadReportVersionHistory(reportId, context.practiceId)

  const referrerOptions =
    report.recipientType === "referrer" && report.fundingApprovalId
      ? await getReferrerEmailOptions(report.fundingApprovalId, context.practiceId)
      : null

  const emailContext = await getQuestionnaireEmailContext(
    context.practiceId,
    context.practitionerProfileId
  )

  const addressOptions: { label: string; value: string }[] = []
  if (referrerOptions?.faxEmail) {
    addressOptions.push({ label: "Fax email", value: referrerOptions.faxEmail })
  }
  if (referrerOptions?.claimsEmail) {
    addressOptions.push({ label: "Claims email", value: referrerOptions.claimsEmail })
  }
  if (referrerOptions?.secureMessaging) {
    addressOptions.push({
      label: "Secure messaging",
      value: referrerOptions.secureMessaging,
    })
  }
  if (referrerOptions?.email) {
    addressOptions.push({ label: "General email", value: referrerOptions.email })
  }

  const defaultSendTo =
    report.recipientType === "client"
      ? client.email?.trim() || ""
      : addressOptions[0]?.value ?? ""
  const clientName = `${client.firstName} ${client.lastName}`
  const isFinalised = report.reportStatus === "finalised"

  return (
    <AppShell>
      <div className="no-print">
        <PageHeader
                page="/clients/[client_id]/reports/[report_id]"
                data={{ clientId, clientName, reportId }}
                kicker="Report"
                title={clientName}
                summary={`${snapshot.reportTitle}${fundingApproval ? ` — ${fundingApproval.approvalTypeName}` : ""}`}
                badge={
                    <StatusBadge
                      status={isFinalised ? "finalised" : "draft"}
                      statusMap={REPORT_STATUS_CONFIG}
                    />
                  }
                action={<>{
                    !isFinalised ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/clients/${clientId}/reports/${reportId}/edit`}>
                          Continue editing
                        </Link>
                      </Button>
                    ) : isFinalised && report.isCurrentVersion ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/clients/${clientId}/reports/${reportId}/edit`}>
                          Edit / Create new version
                        </Link>
                      </Button>
                    ) : undefined
                  }{
                    <ReportActionsToolbar
                      reportId={reportId}
                      isFinalised={isFinalised}
                      defaultSendTo={defaultSendTo}
                      addressOptions={addressOptions}
                      autoOpenSend={openSend === "1"}
                      templateVariables={{
                        recipient_name:
                          report.recipientType === "referrer"
                            ? snapshot.recipient?.name || "Colleague"
                            : client.firstName.trim() || "there",
                        client_name: `${client.firstName} ${client.lastName}`,
                        report_title: snapshot.reportTitle,
                        report_title_lower: snapshot.reportTitle.toLowerCase(),
                        practice_name: emailContext?.practiceName ?? "your practice",
                        practitioner_name: emailContext?.practitionerName ?? "your practitioner",
                      }}
                    />
                  }</>}
              />
      </div>

      <SavedReportView
        clientId={clientId}
        versionNumber={report.versionNumber}
        isCurrentVersion={report.isCurrentVersion}
        snapshot={displaySnapshot}
        useLegacyProgressBody={useLegacyProgressBody}
        fundingApproval={fundingApproval}
        reportingRequirement={reportingRequirement}
        versions={versions}
      />
    </AppShell>
  )
}
