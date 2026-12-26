"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Button } from "@/components/ui/button"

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
        type="button"
        variant="destructive"
        size="sm"
        disabled={isBlocked || loading}
        onClick={() => setOpen(true)}
      >
        {loading ? "Deleting…" : `Delete ${entityName}`}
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
