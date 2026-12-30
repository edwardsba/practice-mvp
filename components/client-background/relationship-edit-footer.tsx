"use client"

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
