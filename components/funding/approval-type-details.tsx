import { CardEditLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import type { loadApprovalType } from "@/lib/record-panels/load"
import { emptyList } from "@/lib/ui/message-words"

/** A funding approval type's details, on its page and in the panel. */
export function ApprovalTypeDetails({
  type,
  editHref,
  page,
}: {
  page: PageRegistryKey
  type: NonNullable<Awaited<ReturnType<typeof loadApprovalType>>>
  editHref?: string
}) {
  return (
    <SectionCards>
      <SectionCard
        title="Details"
        corner={editHref ? <CardEditLink href={editHref} /> : undefined}
      >
        <DetailList>
          <DetailLine label="Approval type name" value={type.name} />
          <DetailLine
            label="Claim type"
            value={
              type.claimTypeName?.trim() ? type.claimTypeName : <EmptyValue />
            }
          />
          <DetailLine
            label="Duration to expiry"
            value={
              type.durationMonths
                ? `${type.durationMonths} months`
                : "No limit"
            }
          />
          <DetailLine
            label="No. of appointments"
            value={
              type.appointmentsApproved != null ? (
                type.appointmentsApproved
              ) : (
                <EmptyValue />
              )
            }
          />
        </DetailList>
      </SectionCard>

      <SectionCard title="Reporting requirements">
        <RecordList
          page={page}
          empty={emptyList("reporting requirements configured", { yet: false })}
          columns={[
            { id: "no", label: "Appointment no.", part: "name" },
            { id: "type", label: "Report type", part: "fact" },
          ]}
          items={type.reports.map((report) => ({
            key: report.reportRequirementId,
            cells: {
              no: String(report.appointmentNumber),
              type: report.reportType,
            },
          }))}
        />
      </SectionCard>
    </SectionCards>
  )
}
