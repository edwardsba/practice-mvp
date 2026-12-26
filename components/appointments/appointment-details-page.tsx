"use client"

import { useRouter } from "next/navigation"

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
  const router = useRouter()
  return (
    <AppointmentDetails
      key={details.appointment.appointmentId}
      details={details}
      page="/appointments/[appointment_id]"
      autoOpenPreSession={
        autoOpenPreSession && !details.isFirstAppointment
      }
      onEdit={() => {
        router.replace(editAppointmentPanelHref(details.appointment.appointmentId))
      }}
    />
  )
}
