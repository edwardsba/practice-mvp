
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { formatCurrency } from "@/lib/appointment-types/format"
import { getAppointmentTypes } from "@/lib/actions/appointment-types"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { requirePractitionerContext } from "@/lib/auth"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function AppointmentTypesPage() {
  const context = await requirePractitionerContext()
  const types = await getAppointmentTypes(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/settings/appointment-types">
        <PageHeader
          page="/settings/appointment-types"
          title="Appointment types"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/settings/appointment-types", "new-appointment-type")}>+ Add appointment type</Button>} />
          }
        />

        <RecordList
          page="/settings/appointment-types"
          empty={emptyList("appointment types")}
          columns={[
            { id: "nickname", label: "Nickname", part: "name" },
            { id: "name", label: "Name", part: "hidden" },
            { id: "claim", label: "Claim type", part: "hidden" },
            { id: "item", label: "Item no.", part: "hidden" },
            { id: "duration", label: "Duration", part: "fact" },
            { id: "fee", label: "Current fee", part: "fact" },
            { id: "status", label: "Status", part: "status" },
          ]}
          items={types.map((type) => ({
            key: type.appointmentTypeId,
            href: `/settings/appointment-types/${type.appointmentTypeId}`,
            cells: {
              nickname: type.isNoShowType
                ? `${type.nickname} No-show`
                : type.nickname,
              name: type.name,
              claim: type.claimTypeName ?? "—",
              item: type.referenceNumber ?? "—",
              duration: formatAppointmentDuration(type.durationMinutes),
              fee: type.currentFee
                ? formatCurrency(type.currentFee.total)
                : "—",
              status: {
                status: type.status === "inactive" ? "inactive" : "active",
                statusMap: ACTIVE_STATUS_CONFIG,
              },
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
