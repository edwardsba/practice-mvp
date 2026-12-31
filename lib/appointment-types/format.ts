import {
  APPOINTMENT_MODE_LABELS,
  type AppointmentMode,
} from "@/lib/appointments/constants"

export function formatAppointmentTypeStatus(status: string) {
  if (status === "active") return "Active"
  if (status === "inactive") return "Inactive"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function formatAppointmentTypeMode(mode: string | null | undefined) {
  if (!mode?.trim()) return "—"
  return APPOINTMENT_MODE_LABELS[mode as AppointmentMode] ?? mode
}

export function formatCurrency(value: string | number | null | undefined) {
  if (value == null || value === "") return "—"
  const amount = typeof value === "number" ? value : Number(value)
  if (Number.isNaN(amount)) return String(value)
  return amount.toLocaleString("en-AU", {
    style: "currency",
    currency: "AUD",
  })
}

/**
 * The fee that applied on a day: today for the settings list, the appointment's own day for
 * an appointment, so raising a fee never changes what an earlier session shows. A fee marked
 * inactive still counts for the days between its dates.
 */
export function feeOn<T extends { startDate: string; endDate: string | null; status: string }>(
  fees: readonly T[],
  day: string
): T | null {
  return (
    fees
      .filter((fee) => fee.startDate <= day && (fee.endDate ? fee.endDate >= day : fee.status === "active"))
      .sort(
        (a, b) =>
          Number(b.status === "active") - Number(a.status === "active") || b.startDate.localeCompare(a.startDate)
      )[0] ?? null
  )
}
