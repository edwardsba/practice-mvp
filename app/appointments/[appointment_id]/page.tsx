import { notFound } from "next/navigation"
import { Suspense } from "react"

import { AppointmentDetailsPage } from "@/components/appointments/appointment-details-page"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { getAppointmentDetails } from "@/lib/actions/appointments"
import { requirePractitionerContext } from "@/lib/auth"

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointment_id: string }>
  searchParams: Promise<{ promptPreSession?: string }>
}) {
  const { appointment_id: appointmentId } = await params
  const { promptPreSession } = await searchParams
  const context = await requirePractitionerContext()

  const details = await getAppointmentDetails(appointmentId)

  if (!details) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/appointments/[appointment_id]">
        <AppointmentDetailsPage
          details={details}
          autoOpenPreSession={promptPreSession === "1"}
        />
        <Suspense fallback={null}>
          <AppointmentPanelHost practiceId={context.practiceId} />
        </Suspense>
      </PageBody>
    </AppShell>
  )
}
