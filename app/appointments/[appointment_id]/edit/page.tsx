import { redirect } from "next/navigation"

import { editAppointmentPanelHref } from "@/lib/appointments/panel-url"

export default async function EditAppointmentPage({
  params,
}: {
  params: Promise<{ appointment_id: string }>
}) {
  const { appointment_id: appointmentId } = await params
  redirect(editAppointmentPanelHref(appointmentId))
}
