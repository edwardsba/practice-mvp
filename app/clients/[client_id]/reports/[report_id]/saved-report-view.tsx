import { ReportDocument } from "@/components/report/report-document"
import { AssessmentSummaryMethodologyNote } from "@/components/report/assessment-summary-methodology-note"
import {
  DocumentCorner,
  DocumentNotices,
  DocumentSentLine,
  PreviousVersions,
} from "@/components/shared/document"
import type { DocumentPage } from "@/lib/documents/kinds"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  DetailLine,
  DetailList,
  EmptyValue,
} from "@/components/shared/details"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { formatDate } from "@/lib/dates/format"

export function SavedReportView({
  page,
  snapshot,
  useLegacyProgressBody = false,
  fundingApproval,
  reportingRequirement,
  defaultSendTo,
  addressOptions,
  templateVariables,
}: {
  page: DocumentPage
  snapshot: ReportSnapshot
  useLegacyProgressBody?: boolean
  fundingApproval: { approvalTypeName: string; startDate: string | null } | null
  reportingRequirement: { appointmentNumber: number; reportType: string } | null
  defaultSendTo?: string
  addressOptions?: { label: string; value: string }[]
  templateVariables?: ReportEmailVariables
}) {

  return (
    <SectionCards>
      <DocumentNotices page={page} />

      <SectionCard
        title="Status"
        screenOnly
        corner={
          <DocumentCorner
            page={page}
            sendBlocked={defaultSendTo ? null : "No recipient address on file"}
            send={
              defaultSendTo && templateVariables
                ? {
                    kind: "report",
                    reportId: page.id,
                    defaultTo: defaultSendTo,
                    addressOptions: addressOptions ?? [],
                    templateVariables,
                  }
                : undefined
            }
          />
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
                    ? ` — Started ${formatDate(fundingApproval.startDate)}`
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
          <DetailLine label="Report" value={page.summary} />
          <DocumentSentLine page={page} />
        </DetailList>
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

      <PreviousVersions
        page="/clients/[client_id]/reports/[report_id]"
        kind="report"
        clientId={page.clientId}
        versions={page.otherVersions}
      />
    </SectionCards>
  )
}
