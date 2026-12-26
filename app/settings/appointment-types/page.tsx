import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/appointment-types/format"
import { getAppointmentTypes } from "@/lib/actions/appointment-types"
import { formatAppointmentDuration } from "@/lib/appointments/format"
import { requirePractitionerContext } from "@/lib/auth"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"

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
            <Button asChild>
              <Link href="/settings/appointment-types/new">
                Add appointment type
              </Link>
            </Button>
          }
        />

        <RecordList
          page="/settings/appointment-types"
          empty="No appointment types yet."
          columns={[
            { id: "nickname", label: "Nickname", part: "name" },
            { id: "name", label: "Name", part: "hidden" },
            { id: "claim", label: "Claim Type", part: "hidden" },
            { id: "item", label: "Item No.", part: "hidden" },
            { id: "duration", label: "Duration", part: "fact" },
            { id: "fee", label: "Current Fee", part: "fact" },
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
