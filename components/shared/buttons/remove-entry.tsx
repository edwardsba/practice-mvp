"use client"

import { Button } from "@/components/shared/buttons/button"
import { besideLook } from "@/lib/ui/button-look"

/**
 * Remove one list entry (BT-7, FD-10).
 * The red Remove sits at the right, at its natural width.
 * `entry` is what the entry is called: the accessible name is "Remove fee row".
 */
export function RemoveEntry({
  entry,
  onClick,
  disabled,
}: {
  entry: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <div className={`flex w-full justify-end ${besideLook}`} data-remove-entry="">
      <Button
        kind="delete"
        type="button"
        disabled={disabled}
        aria-label={`Remove ${entry}`}
        onClick={onClick}
      >
        Remove
      </Button>
    </div>
  )
}
