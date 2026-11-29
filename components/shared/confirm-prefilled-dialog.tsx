"use client"

import { useRef } from "react"

import { ConfirmDialog } from "@/components/ui/confirm-dialog"

/**
 * Confirm dialog for unconfirmed pre-filled answers
 * (assessment form). Built on the shared ConfirmDialog (PN-5).
 */
export function ConfirmPrefilledDialog({
  open,
  title,
  body,
  onGoBack,
  onConfirmAndSave,
  confirmLabel = "Confirm and save",
}: {
  open: boolean
  title: string
  body: string
  onGoBack: () => void
  onConfirmAndSave: () => void
  confirmLabel?: string
}) {
  const confirmedRef = useRef(false)

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (next) return
        if (confirmedRef.current) {
          confirmedRef.current = false
          return
        }
        onGoBack()
      }}
      title={title}
      description={body}
      confirmLabel={confirmLabel}
      onConfirm={() => {
        confirmedRef.current = true
        try {
          onConfirmAndSave()
        } catch (err) {
          confirmedRef.current = false
          throw err
        }
      }}
      tone="default"
    />
  )
}
