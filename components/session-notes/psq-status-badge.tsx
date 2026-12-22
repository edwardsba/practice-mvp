import { EmptyValue } from "@/components/shared/details/empty-value"
import { StatusBadge } from "@/components/ui/status-badge"
import { derivePsqStatus } from "@/lib/session-notes/format"
import { PSQ_STATUS_CONFIG } from "@/lib/status"

export function PsqStatusBadge({
  sentAt,
  psqBatteryStatus,
  empty = "dash",
}: {
  sentAt: Date | null | undefined
  psqBatteryStatus: string | null | undefined
  empty?: "dash" | "not-recorded"
}) {
  const status = derivePsqStatus(sentAt, psqBatteryStatus)

  if (status === "not_sent") {
    if (empty === "not-recorded") return <EmptyValue />
    return <span className="text-sm text-muted-foreground">—</span>
  }

  return <StatusBadge status={status} statusMap={PSQ_STATUS_CONFIG} />
}
