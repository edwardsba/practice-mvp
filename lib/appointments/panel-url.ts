/**
 * URLs that open the shared record panel for appointments and clients (PN-2).
 */

export const PANEL_NEW_APPOINTMENT = "new-appointment"
export const PANEL_APPOINTMENT = "appointment"
export const PANEL_EDIT_APPOINTMENT = "edit-appointment"
export const PANEL_NEW_CLIENT = "new-client"

const PANEL_PARAM_KEYS = ["panel", "id", "time"] as const

export type AppointmentPanelPrefill = {
  date?: string
  time?: string
  clientId?: string
}

function appendPrefill(
  params: URLSearchParams,
  prefill?: AppointmentPanelPrefill
) {
  if (prefill?.date) params.set("date", prefill.date)
  if (prefill?.time) params.set("time", prefill.time)
  if (prefill?.clientId) params.set("clientId", prefill.clientId)
}

export function newAppointmentPanelHref(
  pathname: string,
  current?: URLSearchParams | string,
  prefill?: AppointmentPanelPrefill
): string {
  const params = new URLSearchParams(
    typeof current === "string" ? current : current?.toString()
  )
  params.set("panel", PANEL_NEW_APPOINTMENT)
  params.delete("id")
  appendPrefill(params, prefill)
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

export function viewAppointmentPanelHref(
  pathname: string,
  appointmentId: string,
  current?: URLSearchParams | string
): string {
  const params = new URLSearchParams(
    typeof current === "string" ? current : current?.toString()
  )
  params.set("panel", PANEL_APPOINTMENT)
  params.set("id", appointmentId)
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

export function editAppointmentPanelHref(appointmentId: string): string {
  const params = new URLSearchParams({
    panel: PANEL_EDIT_APPOINTMENT,
    id: appointmentId,
  })
  return `/appointments/${appointmentId}?${params.toString()}`
}

export function newClientPanelHref(
  pathname = "/clients",
  current?: URLSearchParams | string
): string {
  const params = new URLSearchParams(
    typeof current === "string" ? current : current?.toString()
  )
  params.set("panel", PANEL_NEW_CLIENT)
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

/** Drop panel-only query keys; keep calendar view/date and other page params. */
export function stripPanelSearchParams(
  current: URLSearchParams | string
): URLSearchParams {
  const params = new URLSearchParams(
    typeof current === "string" ? current : current.toString()
  )
  for (const key of PANEL_PARAM_KEYS) {
    params.delete(key)
  }
  return params
}

export function pathWithoutPanelParams(
  pathname: string,
  current: URLSearchParams | string
): string {
  const params = stripPanelSearchParams(current)
  const qs = params.toString()
  return qs ? `${pathname}?${qs}` : pathname
}
