import { CardEditLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  formatAppointmentTypeMode,
  formatAppointmentTypeStatus,
  formatCurrency,
} from "@/lib/appointment-types/format"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { formatDate } from "@/lib/dates/format"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import type { loadAppointmentType } from "@/lib/record-panels/load"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"

/** An appointment type's details and fees, on its page and in the panel. */
export function AppointmentTypeDetails({
  type,
  editHref,
  page,
}: {
  page: PageRegistryKey
  type: NonNullable<Awaited<ReturnType<typeof loadAppointmentType>>>
  editHref?: string
}) {
  return (
    <SectionCards>
      <SectionCard
        title="Details"
        corner={editHref ? <CardEditLink href={editHref} /> : undefined}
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
          page={page}
          empty={emptyList("fee rows configured", { yet: false })}
          columns={[
            { id: "fee", label: "Fee", part: "fact" },
            { id: "tax", label: "Tax", part: "fact" },
            { id: "total", label: "Total", part: "fact" },
            { id: "start", label: "Start date", part: "name" },
            { id: "end", label: "End date", part: "fact", labelled: true },
            { id: "status", label: "Status", part: "status" },
          ]}
          items={type.fees.map((fee) => ({
            key: fee.feeId,
            cells: {
              start: formatDate(fee.startDate),
              fee: formatCurrency(fee.fee),
              tax: formatCurrency(fee.tax),
              total: formatCurrency(fee.total),
              end: fee.endDate ? formatDate(fee.endDate) : "Current",
              status: {
                status: fee.status === "inactive" ? "inactive" : "active",
                statusMap: ACTIVE_STATUS_CONFIG,
              },
            },
          }))}
        />
      </SectionCard>
    </SectionCards>
  )
}
