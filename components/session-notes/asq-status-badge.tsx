import { EmptyValue } from "@/components/shared/details/empty-value"
import { StatusBadge } from "@/components/ui/status-badge"
import { deriveAsqStatus } from "@/lib/session-notes/format"
import { ASQ_STATUS_CONFIG } from "@/lib/status"

export function AsqStatusBadge({
  asqCompleted,
  empty = "dash",
}: {
  asqCompleted: boolean | null | undefined
  empty?: "dash" | "not-recorded"
}) {
  const status = deriveAsqStatus(asqCompleted)

  if (status === "not_done") {
    if (empty === "not-recorded") return <EmptyValue />
    return <span className="text-sm text-muted-foreground">—</span>
  }

  return <StatusBadge status={status} statusMap={ASQ_STATUS_CONFIG} />
}
