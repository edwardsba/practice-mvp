"use client"

import { SAVING } from "@/lib/ui/message-words"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { SidePanelFooter } from "@/components/shared/side-panel"

/**
 * Shared Cancel / Save footer for relationship person and draft forms.
 * Remove stays on the left for existing people only.
 */
export function RelationshipEditFooter({
  saving = false,
  saveDisabled = false,
  saveLabel = "Save",
  onRemove,
  onCancel,
  onSave,
  error,
}: {
  saving?: boolean
  saveDisabled?: boolean
  saveLabel?: string
  onRemove?: () => void
  onCancel: () => void
  onSave: () => void
  error?: string | null
}) {
  return (
    <SidePanelFooter
      saving={saving}
      saveDisabled={saveDisabled}
      saveLabel={saveLabel}
      onRemove={onRemove}
      onCancel={onCancel}
      onSave={onSave}
      error={error}
    />
  )
}

/** Interview section footer: Discard + Save. */
export function RelationshipSectionFooter({
  unsavedCount,
  saving = false,
  onDiscard,
  onSave,
}: {
  unsavedCount: number
  saving?: boolean
  onDiscard: () => void
  onSave: () => void
}) {
  return (
    <div className="space-y-2 border-t pt-3">
      {unsavedCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {unsavedCount} unsaved change{unsavedCount === 1 ? "" : "s"}
        </p>
      ) : null}
      <ButtonRow
        pending={saving}
        main={
          <Button
            kind="main"
            type="button"
            disabled={unsavedCount === 0}
            pending={saving}
            pendingWords={SAVING}
            onClick={onSave}
          >
            Save
          </Button>
        }
        secondary={
          <Button
            kind="secondary"
            type="button"
            disabled={unsavedCount === 0}
            onClick={onDiscard}
          >
            Discard
          </Button>
        }
      />
    </div>
  )
}
