import { notFound } from "next/navigation"

import { AppointmentDetailsPage } from "@/components/appointments/appointment-details-page"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { getAppointmentDetails } from "@/lib/actions/appointments"

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointment_id: string }>
  searchParams: Promise<{ promptPreSession?: string }>
}) {
  const { appointment_id: appointmentId } = await params
  const { promptPreSession } = await searchParams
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
      </PageBody>
    </AppShell>
  )
}
