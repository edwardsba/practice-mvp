import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard } from "@/components/shared/section-card"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { getFundingApprovalTypeById } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"

export default async function FundingApprovalTypeDetailPage({
  params,
}: {
  params: Promise<{ type_id: string }>
}) {
  const { type_id: typeId } = await params
  const context = await requirePractitionerContext()
  const type = await getFundingApprovalTypeById(context.practiceId, typeId)

  if (!type) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/funding/approval-types/[type_id]">
        <PageHeader
          page="/funding/approval-types/[type_id]"
          data={{ typeId, typeName: type.name }}
          kicker="Funding approval type"
          title={type.name}
          summary={type.claimTypeName ?? "No claim type set"}
        />

        <SectionCard
          title="Details"
          corner={
            <CardEditLink href={`/funding/approval-types/${typeId}/edit`} />
          }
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
            page="/funding/approval-types/[type_id]"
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
      </PageBody>
    </AppShell>
  )
}
