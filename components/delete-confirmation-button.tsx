"use client"

import { DELETING } from "@/lib/ui/message-words"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"

export function DeleteConfirmationButton({
  onDelete,
  entityName,
  blockedReason,
  isLoading = false,
  dangerouslyRequireConfirmation = false,
  confirmationMessage,
}: {
  onDelete: () => Promise<void>
  entityName: string
  blockedReason?: string
  isLoading?: boolean
} & (
  | { dangerouslyRequireConfirmation?: false; confirmationMessage?: string }
  | { dangerouslyRequireConfirmation: true; confirmationMessage: string }
)) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const loading = isLoading || pending
  const isBlocked = Boolean(blockedReason)

  const description = dangerouslyRequireConfirmation
    ? confirmationMessage
    : `This permanently deletes this ${entityName.toLowerCase()}. This can't be undone.`

  async function handleConfirm() {
    setPending(true)
    try {
      await onDelete()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-8 border-t pt-6">
      {blockedReason ? (
        <p className="mb-3 text-sm text-muted-foreground">{blockedReason}</p>
      ) : null}

      <Button
        kind="delete"
        type="button"
        disabled={isBlocked}
        pending={loading}
        pendingWords={DELETING}
        onClick={() => setOpen(true)}
      >
        {`Delete ${entityName}`}
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${entityName}?`}
        description={description}
        confirmLabel="Delete"
        onConfirm={handleConfirm}
        tone="destructive"
        requireText={
          dangerouslyRequireConfirmation ? "DELETE" : undefined
        }
      />
    </div>
  )
}
