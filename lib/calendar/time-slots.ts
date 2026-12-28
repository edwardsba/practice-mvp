import type { CalendarAppointment } from "@/lib/appointments/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export function parseTimeString(time: string): { hour: number; minute: number } {
  const normalized = time.trim().slice(0, 5)
  const [hours, minutes] = normalized.split(":").map((part) => Number(part))
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return { hour: 7, minute: 0 }
  }
  return { hour: hours, minute: minutes }
}

export function parseTimeStringToMinutes(time: string): number {
  const { hour, minute } = parseTimeString(time)
  return hour * 60 + minute
}

export function generateCalendarTimeSlots(
  startHour: number,
  endHour: number,
  intervalMinutes: number
): string[] {
  const slots: string[] = []
  let currentMinutes = startHour * 60
  const endMinutes = endHour * 60

  while (currentMinutes <= endMinutes) {
    const hour = Math.floor(currentMinutes / 60)
    const minute = currentMinutes % 60
    slots.push(
      `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
    )
    if (currentMinutes >= endMinutes) break
    currentMinutes += intervalMinutes
  }

  return slots
}

export function normalizeAppointmentTime(time: string): string {
  return time.slice(0, 5)
}

export function groupAppointmentsByDate(
  appointments: CalendarAppointment[]
): Map<string, CalendarAppointment[]> {
  const grouped = new Map<string, CalendarAppointment[]>()

  for (const appointment of appointments) {
    const existing = grouped.get(appointment.appointmentDate) ?? []
    existing.push(appointment)
    grouped.set(appointment.appointmentDate, existing)
  }

  for (const [date, dayAppointments] of grouped) {
    grouped.set(
      date,
      dayAppointments.sort((left, right) =>
        normalizeAppointmentTime(left.appointmentTime).localeCompare(
          normalizeAppointmentTime(right.appointmentTime)
        )
      )
    )
  }

  return grouped
}

export function formatAppointmentClientName(
  appointment: CalendarAppointment
): string {
  return clientNameOnScreen({ firstName: appointment.clientFirstName, preferredName: appointment.clientPreferredName, lastName: appointment.clientLastName })
}

