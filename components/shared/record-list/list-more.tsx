"use client"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { StatusLine } from "@/components/shared/messages"
import { showing, working } from "@/lib/ui/message-words"

export function ListMore({
  shown,
  total,
  pending = false,
  onMore,
}: {
  shown: number
  total: number
  pending?: boolean
  onMore: () => void
}) {
  if (shown >= total) return null
  return (
    <div className="space-y-2 pt-3">
      <StatusLine>{showing(shown, total)}</StatusLine>
      <ButtonRow
        secondary={
          <Button kind="secondary" type="button" pending={pending} pendingWords={working("Loading")} onClick={onMore}>
            Show more
          </Button>
        }
      />
    </div>
  )
}
