import { redirect } from "next/navigation"

import { newAppointmentPanelHref } from "@/lib/appointments/panel-url"

export default async function NewAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string
    time?: string
    clientId?: string
  }>
}) {
  const { date, time, clientId } = await searchParams
  redirect(
    newAppointmentPanelHref("/calendar", undefined, {
      date,
      time,
      clientId,
    })
  )
}
