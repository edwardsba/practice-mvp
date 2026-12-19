import { notFound } from "next/navigation"
import { Suspense } from "react"

import { AppointmentDetailsPage } from "@/components/appointments/appointment-details-page"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { loadAppointmentForPractice } from "@/lib/appointments/load"
import { requirePractitionerContext } from "@/lib/auth"
import { loadSessionNoteForAppointment } from "@/lib/session-notes/load"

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

  const [appointment, linkedSessionNote] = await Promise.all([
    loadAppointmentForPractice(appointmentId, context.practiceId),
    loadSessionNoteForAppointment(appointmentId, context.practiceId),
  ])

  if (!appointment) {
    notFound()
  }

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/appointments/[appointment_id]"
          data={{
            clientId: appointment.clientId,
            appointmentId,
            appointmentDate: appointment.appointmentDate,
          }}
        />
      </div>
      <AppointmentDetailsPage
        appointment={appointment}
        linkedSessionNote={linkedSessionNote}
        autoOpenPreSession={promptPreSession === "1"}
      />
      <Suspense fallback={null}>
        <AppointmentPanelHost practiceId={context.practiceId} />
      </Suspense>
    </AppShell>
  )
}
