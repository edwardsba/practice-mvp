import Link from "next/link"

import { ReportDocument } from "@/components/report/report-document"
import { AssessmentSummaryMethodologyNote } from "@/components/report/assessment-summary-methodology-note"
import { CardEditLink } from "@/components/shared/card-corner"
import { DocumentMenu } from "@/components/shared/document-menu"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"
import { formatDisplayDate } from "@/lib/funding/format"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import type { ReportVersionSummary } from "@/lib/reports/version-history"

function formatVersionDate(value: Date) {
  return value.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

export function SavedReportView({
  clientId,
  reportId,
  isFinalised,
  versionNumber,
  isCurrentVersion,
  snapshot,
  useLegacyProgressBody = false,
  fundingApproval,
  reportingRequirement,
  versions,
  defaultSendTo,
  addressOptions,
  templateVariables,
  autoOpenSend = false,
}: {
  clientId: string
  reportId: string
  isFinalised: boolean
  versionNumber: number
  isCurrentVersion: boolean
  snapshot: ReportSnapshot
  useLegacyProgressBody?: boolean
  fundingApproval: { approvalTypeName: string; startDate: string | null } | null
  reportingRequirement: { appointmentNumber: number; reportType: string } | null
  versions: ReportVersionSummary[]
  defaultSendTo?: string
  addressOptions?: { label: string; value: string }[]
  templateVariables?: ReportEmailVariables
  autoOpenSend?: boolean
}) {
  const currentVersion = versions.find((v) => v.isCurrentVersion)

  return (
    <SectionCards>
      <SectionCard
        title="Status"
        screenOnly
        corner={
          !isFinalised ? (
            <>
              <CardEditLink
                href={`/clients/${clientId}/reports/${reportId}/edit`}
              >
                Continue editing
              </CardEditLink>
              <DocumentMenu
                label="Report menu"
                downloadHref={`/api/reports/${reportId}/pdf`}
              />
            </>
          ) : isCurrentVersion ? (
            <>
              <CardEditLink
                href={`/clients/${clientId}/reports/${reportId}/edit`}
              />
              <DocumentMenu
                label="Report menu"
                downloadHref={`/api/reports/${reportId}/pdf`}
                sendLabel={isFinalised ? "Send report" : undefined}
                sendDisabledReason={
                  isFinalised && !defaultSendTo
                    ? "No recipient address on file"
                    : null
                }
                send={
                  isFinalised && defaultSendTo && templateVariables
                    ? {
                        kind: "report",
                        reportId,
                        defaultTo: defaultSendTo,
                        addressOptions: addressOptions ?? [],
                        templateVariables,
                      }
                    : undefined
                }
                autoOpenSend={autoOpenSend}
              />
            </>
          ) : (
            <DocumentMenu
              label="Report menu"
              downloadHref={`/api/reports/${reportId}/pdf`}
              sendLabel={isFinalised ? "Send report" : undefined}
              sendDisabledReason={
                isFinalised && !defaultSendTo
                  ? "No recipient address on file"
                  : null
              }
              send={
                isFinalised && defaultSendTo && templateVariables
                  ? {
                      kind: "report",
                      reportId,
                      defaultTo: defaultSendTo,
                      addressOptions: addressOptions ?? [],
                      templateVariables,
                    }
                  : undefined
              }
              autoOpenSend={autoOpenSend}
            />
          )
        }
      >
        <DetailList>
          <DetailLine
            label="Linked funding approval"
            value={
              fundingApproval ? (
                <>
                  {fundingApproval.approvalTypeName}
                  {fundingApproval.startDate
                    ? ` — Started ${formatDisplayDate(fundingApproval.startDate)}`
                    : ""}
                </>
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine
            label="Linked reporting requirement"
            value={
              reportingRequirement ? (
                `Session ${reportingRequirement.appointmentNumber} · ${reportingRequirement.reportType}`
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine
            label="Report status"
            value={`Version ${versionNumber}${isCurrentVersion ? " · Current" : " · Superseded"}`}
          />
        </DetailList>
        {!isCurrentVersion && currentVersion ? (
          <p className="mt-4 text-sm text-muted-foreground">
            This version has been superseded.{" "}
            <ValueLink
              href={`/clients/${clientId}/reports/${currentVersion.simpleReportId}`}
            >
              View the current version →
            </ValueLink>
          </p>
        ) : null}
      </SectionCard>

      {snapshot.templateKey === "background_report" ? null : (
        <AssessmentSummaryMethodologyNote />
      )}

      <div id="report-print-area" className="report-print-area">
        <ReportDocument
          snapshot={snapshot}
          readOnly
          omitEmptySections
          useLegacyProgressBody={useLegacyProgressBody}
        />
      </div>

      {versions.length > 1 ? (
        <SectionCard title="Version history" screenOnly>
          <ul className="space-y-2">
            {versions.map((version) => (
              <li key={version.simpleReportId}>
                <Link
                  href={`/clients/${clientId}/reports/${version.simpleReportId}`}
                  className={`text-sm hover:underline ${
                    version.isCurrentVersion
                      ? "font-semibold text-primary"
                      : "text-primary"
                  }`}
                >
                  Version {version.versionNumber} —{" "}
                  {formatVersionDate(version.createdAt)}
                  {version.reportStatus !== "finalised" ? " (draft)" : ""}
                  {version.isCurrentVersion ? (
                    <span className="ml-2 font-medium text-foreground">
                      (Current)
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </SectionCards>
  )
}
