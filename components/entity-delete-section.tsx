"use client"

import { useEffect, useState } from "react"

import { DeleteConfirmationButton } from "@/components/delete-confirmation-button"
import { throwDeleteFailure } from "@/lib/delete/throw-delete-failure"
import { DELETE_KIND_LABELS, type DeleteKind } from "@/lib/delete/delete-kinds"
import { whyBlockedForUi } from "@/lib/delete/why-blocked-action"
import type { WhyBlockedResult } from "@/lib/delete/delete-types"
import { CHECK_FAILED } from "@/lib/delete/delete-wording"

type DeleteResult = {
  error?: string
  blockedReason?: string
  hasReports?: boolean
}

type DeleteAction = (options?: {
  acknowledgeReports?: boolean
}) => Promise<DeleteResult | void>

export function EntityDeleteSection({
  kind,
  id,
  deleteAction,
}: {
  kind: DeleteKind
  id: string
  deleteAction: DeleteAction
}) {
  const [status, setStatus] = useState<WhyBlockedResult | null>(null)

  useEffect(() => {
    let cancelled = false
    void whyBlockedForUi(kind, id).then(
      (next) => {
        if (!cancelled) setStatus(next)
      },
      () => {
        if (!cancelled) setStatus({ blockedReason: CHECK_FAILED, nameOnScreen: DELETE_KIND_LABELS[kind] })
      }
    )
    return () => {
      cancelled = true
    }
  }, [kind, id])

  if (!status) return null

  const entityName = status.nameOnScreen ?? DELETE_KIND_LABELS[kind]
  const onDelete = async () => {
    const result = await deleteAction(
      status.extraConfirm ? { acknowledgeReports: true } : undefined
    )
    throwDeleteFailure(result)
  }

  if (status.extraConfirm) {
    return (
      <DeleteConfirmationButton
        entityName={entityName}
        blockedReason={status.confirmationMessage ? status.blockedReason : CHECK_FAILED}
        dangerouslyRequireConfirmation
        confirmationMessage={status.confirmationMessage ?? CHECK_FAILED}
        onDelete={onDelete}
      />
    )
  }

  return (
    <DeleteConfirmationButton
      entityName={entityName}
      blockedReason={status.blockedReason}
      draftOf={status.draftOf}
      onDelete={onDelete}
    />
  )
}
