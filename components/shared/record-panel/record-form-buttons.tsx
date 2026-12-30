"use client"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { SAVING } from "@/lib/ui/message-words"

/** Save and Cancel for every form in the record panel (PN-2). They are drawn in its footer. */
export function RecordFormButtons({ pending, error }: { pending: boolean; error?: string | null }) {
  const dismiss = useSidePanelDismiss()
  return (
    <ButtonRow
      pending={pending}
      error={error}
      main={
        <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
          Save
        </Button>
      }
      secondary={
        <Button kind="secondary" type="button" onClick={() => dismiss?.()}>
          Cancel
        </Button>
      }
    />
  )
}
