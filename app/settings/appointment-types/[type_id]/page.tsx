import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { AppointmentTypeDetails } from "@/components/appointment-types/appointment-type-details"
import { panelHref } from "@/lib/navigation/panel-url"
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

        <AppointmentTypeDetails
          page="/settings/appointment-types/[type_id]"
          type={type}
          editHref={panelHref(`/settings/appointment-types/${typeId}`, "edit-appointment-type", { id: typeId })}
        />
      </PageBody>
    </AppShell>
  )
}
