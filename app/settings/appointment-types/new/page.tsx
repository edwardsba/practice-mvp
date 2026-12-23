import { AppointmentTypeForm } from "@/components/appointment-types/appointment-type-form"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { getClaimTypesForAppointmentTypes } from "@/lib/actions/appointment-types"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewAppointmentTypePage() {
  const context = await requirePractitionerContext()
  const claimTypes = await getClaimTypesForAppointmentTypes(context.practiceId)

  return (
    <AppShell>
      <PageHeader page="/settings/appointment-types/new" title="New appointment type" />

      <AppointmentTypeForm
        practiceId={context.practiceId}
        claimTypes={claimTypes}
        cancelHref="/settings/appointment-types"
      />
    </AppShell>
  )
}
