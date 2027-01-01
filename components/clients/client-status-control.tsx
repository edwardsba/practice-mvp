"use client"


import { usePageMove } from "@/components/shared/leaving"
import { updateClientStatus } from "@/app/clients/[client_id]/actions"
import { StatusTransitionControl } from "@/components/ui/status-transition-control"
import {
  CLIENT_STATUS_CONFIG,
  CLIENT_STATUS_TRANSITIONS,
} from "@/lib/status"
import { UserMessage } from "@/lib/ui/user-message"

export function ClientStatusControl({
  clientId,
  currentStatus,
}: {
  clientId: string
  currentStatus: string
}) {
  const move = usePageMove()

  return (
    <StatusTransitionControl
      status={currentStatus}
      statusMap={CLIENT_STATUS_CONFIG}
      transitions={CLIENT_STATUS_TRANSITIONS}
      onTransition={async (newStatus) => {
        const result = await updateClientStatus(clientId, newStatus)
        if (result?.error) throw new UserMessage(result.error)
        move.refresh()
      }}
    />
  )
}
