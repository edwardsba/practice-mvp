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
  dangerouslyRequireConfirmation?: boolean
  /** Custom message shown when extra confirmation is required. Falls back
   * to the client/reports wording below if not provided. */
  confirmationMessage?: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const loading = isLoading || pending
  const isBlocked = Boolean(blockedReason)

  const description = dangerouslyRequireConfirmation
    ? (confirmationMessage ??
      'This client has reports on file. You must type the word "DELETE" below to confirm you understand this action cannot be undone.')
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
