import { ReportDocument } from "@/components/report/report-document"
import { AssessmentSummaryMethodologyNote } from "@/components/report/assessment-summary-methodology-note"
import {
  DocumentCorner,
  DocumentNotices,
  DocumentSentLine,
  PreviousVersions,
} from "@/components/shared/document"
import type { DocumentPage, DocumentSend } from "@/lib/documents/kinds"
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
  fundingApproval,
  reportingRequirement,
  send,
}: {
  page: DocumentPage
  snapshot: ReportSnapshot
  fundingApproval: { approvalTypeName: string; startDate: string | null } | null
  reportingRequirement: { appointmentNumber: number; reportType: string } | null
  send: DocumentSend | null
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
            send={send}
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
          omitEmptySections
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
