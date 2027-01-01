"use client"


import { usePageMove } from "@/components/shared/leaving"
import { transitionAppointmentStatus } from "@/app/appointments/actions"
import { StatusTransitionControl } from "@/components/ui/status-transition-control"
import {
  APPOINTMENT_STATUS_CONFIG,
  APPOINTMENT_STATUS_TRANSITIONS,
} from "@/lib/status"
import { UserMessage } from "@/lib/ui/user-message"

export function AppointmentStatusControl({
  appointmentId,
  currentStatus,
}: {
  appointmentId: string
  currentStatus: string
}) {
  const move = usePageMove()

  return (
    <StatusTransitionControl
      status={currentStatus}
      statusMap={APPOINTMENT_STATUS_CONFIG}
      transitions={APPOINTMENT_STATUS_TRANSITIONS}
      onTransition={async (newStatus) => {
        const result = await transitionAppointmentStatus(
          appointmentId,
          newStatus
        )
        if (result?.error) throw new UserMessage(result.error)
        move.refresh()
      }}
    />
  )
}
