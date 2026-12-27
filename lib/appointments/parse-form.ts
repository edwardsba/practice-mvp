import { enter, choose } from "@/lib/ui/message-words"
import {
  APPOINTMENT_DURATIONS,
  APPOINTMENT_MODES,
  type AppointmentDuration,
  type AppointmentMode,
} from "@/lib/appointments/constants"

export type AppointmentFormValues = {
  clientId: string
  appointmentDate: string
  appointmentTime: string
  durationMinutes: AppointmentDuration
  mode: AppointmentMode
  fundingApprovalId: string | null
  appointmentTypeId: string | null
  membershipId: string | null
  notes: string | null
}

function normalizeTime(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  const seconds = match[3] ? Number(match[3]) : 0

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    Number.isNaN(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return null
  }

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export function parseAppointmentFormData(
  formData: FormData
): AppointmentFormValues | { error: string } {
  const clientId = String(formData.get("client_id") ?? "").trim()
  const appointmentDate = String(formData.get("appointment_date") ?? "").trim()
  const appointmentTimeRaw = String(formData.get("appointment_time") ?? "").trim()
  const durationRaw = Number(formData.get("duration_minutes"))
  const modeRaw = String(formData.get("mode") ?? "face_to_face")
    .trim()
    .toLowerCase()
  const notes = String(formData.get("notes") ?? "").trim() || null
  const fundingApprovalIdRaw = String(
    formData.get("funding_approval_id") ?? ""
  ).trim()
  const fundingApprovalId = fundingApprovalIdRaw || null
  const appointmentTypeIdRaw = String(
    formData.get("appointment_type_id") ?? ""
  ).trim()
  const appointmentTypeId = appointmentTypeIdRaw || null
  const membershipIdRaw = String(formData.get("membership_id") ?? "").trim()
  const membershipId = membershipIdRaw || null

  if (!clientId) {
    return { error: choose("a client") }
  }

  if (!appointmentDate || !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)) {
    return { error: enter("a valid appointment date") }
  }

  const appointmentTime = normalizeTime(appointmentTimeRaw)
  if (!appointmentTime) {
    return { error: enter("a valid appointment time") }
  }

  if (!APPOINTMENT_DURATIONS.includes(durationRaw as AppointmentDuration)) {
    return { error: enter("a duration") }
  }

  if (!APPOINTMENT_MODES.includes(modeRaw as AppointmentMode)) {
    return { error: choose("a mode") }
  }

  return {
    clientId,
    appointmentDate,
    appointmentTime,
    durationMinutes: durationRaw as AppointmentDuration,
    mode: modeRaw as AppointmentMode,
    fundingApprovalId,
    appointmentTypeId,
    membershipId,
    notes,
  }
}
