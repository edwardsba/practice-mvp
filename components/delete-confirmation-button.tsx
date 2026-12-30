"use client"

import { DELETING } from "@/lib/ui/message-words"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import type { DraftOf } from "@/lib/delete/delete-types"
import { DELETE_DRAFT, deletesDraft } from "@/lib/delete/delete-wording"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"

export function DeleteConfirmationButton({
  onDelete,
  entityName,
  blockedReason,
  isLoading = false,
  dangerouslyRequireConfirmation = false,
  confirmationMessage,
  draftOf,
}: {
  onDelete: () => Promise<void>
  entityName: string
  blockedReason?: string
  isLoading?: boolean
  /** A draft document: it says so, and which version stays (DP-11). */
  draftOf?: DraftOf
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
    : draftOf
      ? deletesDraft(draftOf.stays)
      : `This permanently deletes this ${entityName}. This can't be undone.`
  const deleteWords = draftOf ? DELETE_DRAFT : `Delete ${entityName}`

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
        {deleteWords}
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`${deleteWords}?`}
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
