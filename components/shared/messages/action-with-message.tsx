"use client"

import type { ReactNode } from "react"

import { ActionError } from "@/components/shared/messages/action-error"
import { StatusLine } from "@/components/shared/messages/status-line"

/**
 * A control that is not in a ButtonRow, with its error or status line
 * directly under it (MS-2, MS-5). The error wins over the status line.
 */
export function ActionWithMessage({
  control,
  error,
  status,
  pending = false,
}: {
  control: ReactNode
  error?: string | null
  status?: string | null
  pending?: boolean
}) {
  const showError = !pending && Boolean(error?.trim())
  const showStatus = !showError && Boolean(status?.trim())
  return (
    <div className="flex min-w-0 flex-col items-start gap-3" data-action-with-message="">
      {control}
      {showError ? <ActionError>{error}</ActionError> : null}
      {showStatus ? <StatusLine>{status}</StatusLine> : null}
    </div>
  )
}
