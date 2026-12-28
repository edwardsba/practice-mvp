import { APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from "@/lib/appointments/constants"

export {
  PRACTICE_TIMEZONE,
  SYDNEY_TIMEZONE,
  todayDateString,
  sydneyDatePlusDays,
  formatDateForInput,
  practiceLocalToUtc,
} from "@/lib/dates/practice-time"

export function formatAppointmentDuration(minutes: number): string {
  return `${minutes} min`
}

export function formatAppointmentStatus(status: string): string {
  if (status in APPOINTMENT_STATUS_LABELS) {
    return APPOINTMENT_STATUS_LABELS[status as AppointmentStatus]
  }
  return status
}
