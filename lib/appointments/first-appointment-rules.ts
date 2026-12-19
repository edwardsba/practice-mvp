/**
 * Pure first-appointment and welcome-offer rules (IN.4b). No database.
 */

export function isFirstAppointmentAmong(
  appointments: Array<{ appointmentId: string; status: string }>,
  appointmentId: string
): boolean {
  return !appointments.some(
    (row) =>
      row.appointmentId !== appointmentId && row.status !== "cancelled"
  )
}

export function appointmentSaveDetailsFlags(input: {
  isAdd: boolean
  appointmentDate: string
  today: string
  movedToToday?: boolean
  isFirstAppointment: boolean
  welcomeSentAt: Date | string | null
}): { promptPreSession: boolean; offerWelcome: boolean } {
  const welcomePending =
    input.isFirstAppointment && input.welcomeSentAt == null
  const offerWelcome = input.isAdd && welcomePending
  const sameDayTrigger = input.isAdd
    ? input.appointmentDate === input.today
    : Boolean(input.movedToToday)
  return {
    offerWelcome,
    promptPreSession: sameDayTrigger && !welcomePending,
  }
}
