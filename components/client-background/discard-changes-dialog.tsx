"use client"

import { Button, ButtonRow } from "@/components/shared/buttons"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * In-page "Discard changes?" dialog (not window.confirm).
 * Shared by Client Background and the Interview relationships UI.
 */
export function DiscardChangesDialog({
  open,
  onDiscard,
  onKeepEditing,
}: {
  open: boolean
  onDiscard: () => void
  onKeepEditing: () => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onKeepEditing()
      }}
    >
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Discard changes?</DialogTitle>
          <DialogDescription>
            You have unsaved changes. Discard them, or keep editing.
          </DialogDescription>
        </DialogHeader>
        <ButtonRow
          main={
            <Button kind="delete" type="button" onClick={onDiscard}>
              Discard
            </Button>
          }
          secondary={
            <Button kind="secondary" type="button" onClick={onKeepEditing}>
              Keep editing
            </Button>
          }
        />
      </DialogContent>
    </Dialog>
  )
}
