import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { SectionCard } from "@/components/shared/section-card"
import {
  formatAppointmentTypeMode,
  formatAppointmentTypeStatus,
  formatCurrency,
  formatDisplayDate,
} from "@/lib/appointment-types/format"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { getAppointmentTypeById } from "@/lib/actions/appointment-types"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { requirePractitionerContext } from "@/lib/auth"

export default async function AppointmentTypeDetailPage({
  params,
}: {
  params: Promise<{ type_id: string }>
}) {
  const { type_id: typeId } = await params
  const context = await requirePractitionerContext()
  const type = await getAppointmentTypeById(context.practiceId, typeId)

  if (!type) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/settings/appointment-types/[type_id]">
        <PageHeader
          page="/settings/appointment-types/[type_id]"
          data={{ typeId, typeName: type.nickname }}
          kicker="Appointment type"
          title={type.nickname}
          summary={`${formatAppointmentDuration(type.durationMinutes)} · ${type.claimTypeName ?? "No claim type"}`}
        />

        <SectionCard
          title="Details"
          corner={
            <CardCorner>
              <CardEditLink
                href={`/settings/appointment-types/${typeId}/edit`}
              />
            </CardCorner>
          }
        >
          <DetailList>
            <DetailLine label="Nickname" value={type.nickname} />
            <DetailLine label="Name" value={type.name} />
            <DetailLine
              label="Reference number"
              value={
                type.referenceNumber?.trim() ? (
                  type.referenceNumber
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Claim type"
              value={
                type.claimTypeName?.trim() ? type.claimTypeName : <EmptyValue />
              }
            />
            <DetailLine
              label="Mode"
              value={formatAppointmentTypeMode(type.mode)}
            />
            <DetailLine
              label="Duration"
              value={formatAppointmentDuration(type.durationMinutes)}
            />
            <DetailLine
              label="Status"
              value={formatAppointmentTypeStatus(type.status)}
            />
            <DetailLine
              label="No-show fee type"
              value={
                type.isNoShowType ? "Yes — used for no-show appointments" : "No"
              }
            />
          </DetailList>
        </SectionCard>

        <SectionCard title="Fee details">
          <RecordList
            page="/settings/appointment-types/[type_id]"
            empty="No fee rows configured."
            columns={[
              { id: "fee", label: "Fee", part: "fact" },
              { id: "tax", label: "Tax", part: "fact" },
              { id: "total", label: "Total", part: "fact" },
              { id: "start", label: "Start Date", part: "name" },
              { id: "end", label: "End Date", part: "fact", labelled: true },
              { id: "status", label: "Status", part: "status" },
            ]}
            items={type.fees.map((fee) => ({
              key: fee.feeId,
              cells: {
                start: formatDisplayDate(fee.startDate),
                fee: formatCurrency(fee.fee),
                tax: formatCurrency(fee.tax),
                total: formatCurrency(fee.total),
                end: fee.endDate ? formatDisplayDate(fee.endDate) : "Current",
                status: {
                  status: fee.status === "inactive" ? "inactive" : "active",
                  statusMap: ACTIVE_STATUS_CONFIG,
                },
              },
            }))}
          />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
