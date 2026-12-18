"use client"

import { useRouter } from "next/navigation"

import {
  AppointmentDetails,
  type AppointmentDetailsAppointment,
  type AppointmentDetailsSessionNote,
} from "@/components/appointments/appointment-details"
import { editAppointmentPanelHref } from "@/lib/appointments/panel-url"

export function AppointmentDetailsPage({
  appointment,
  linkedSessionNote,
  autoOpenPreSession,
}: {
  appointment: AppointmentDetailsAppointment
  linkedSessionNote: AppointmentDetailsSessionNote
  autoOpenPreSession: boolean
}) {
  const router = useRouter()
  return (
    <AppointmentDetails
      appointment={appointment}
      linkedSessionNote={linkedSessionNote}
      autoOpenPreSession={autoOpenPreSession}
      onEdit={() => {
        router.replace(editAppointmentPanelHref(appointment.appointmentId))
      }}
    />
  )
}
