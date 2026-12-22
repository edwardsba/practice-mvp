import { InternalError } from "@/lib/ui/user-message"
/** One time-list builder. Callers always pass the practitioner's interval. */

export function buildAppointmentTimeOptions(
  intervalMinutes: number,
  span: "appointments" | "day" = "appointments"
): string[] {
  if (!Number.isInteger(intervalMinutes) || intervalMinutes <= 0) {
    throw new InternalError("A time interval is required.")
  }
  const options: string[] = []
  if (span === "day") {
    for (let minutes = 0; minutes < 24 * 60; minutes += intervalMinutes) {
      const hour = Math.floor(minutes / 60)
      const minute = minutes % 60
      options.push(
        `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`
      )
    }
    return options
  }
  for (let hour = 7; hour <= 20; hour++) {
    for (let minute = 0; minute < 60; minute += intervalMinutes) {
      if (hour === 20 && minute > 0) break
      options.push(
        `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`
      )
    }
  }
  return options
}

export function formatTimeForInput(value: string | null | undefined): string {
  if (!value) return ""
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return value
  return `${match[1].padStart(2, "0")}:${match[2]}:00`
}

export function formatTimeLabel(time: string): string {
  const [hours, minutes] = time.split(":").map((part) => Number(part))
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time
  const suffix = hours >= 12 ? "pm" : "am"
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`
}

export type TimeOption = {
  value: string
  label: string
  asBooked: boolean
}

/** Steps of the interval, plus a saved off-step value kept as "as booked". */
export function timeOptionsForValue(
  intervalMinutes: number,
  savedValue: string | null | undefined,
  span: "appointments" | "day" = "appointments"
): TimeOption[] {
  const options = buildAppointmentTimeOptions(intervalMinutes, span)
  const saved = formatTimeForInput(savedValue ?? "")
  const values = saved && !options.includes(saved) ? [...options, saved].sort() : options
  return values.map((value) => {
    const asBooked = Boolean(saved) && value === saved && !options.includes(saved)
    const label = formatTimeLabel(value)
    return {
      value,
      label: asBooked ? `${label} · as booked` : label,
      asBooked,
    }
  })
}
