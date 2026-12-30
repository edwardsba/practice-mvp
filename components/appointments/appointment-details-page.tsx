"use client"


import { usePageMove } from "@/components/shared/leaving"
import {
  AppointmentDetails,
  type AppointmentDetailsData,
} from "@/components/appointments/appointment-details"
import { editAppointmentPanelHref } from "@/lib/appointments/panel-url"

export function AppointmentDetailsPage({
  details,
  autoOpenPreSession,
}: {
  details: AppointmentDetailsData
  autoOpenPreSession: boolean
}) {
  const move = usePageMove()
  return (
    <AppointmentDetails
      key={details.appointment.appointmentId}
      details={details}
      page="/appointments/[appointment_id]"
      autoOpenPreSession={
        autoOpenPreSession && !details.isFirstAppointment
      }
      onEdit={() => {
        move.instead(editAppointmentPanelHref(details.appointment.appointmentId))
      }}
    />
  )
}
