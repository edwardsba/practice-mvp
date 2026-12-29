"use client"

import { useActionState } from "react"

import { useLatestError } from "@/components/shared/messages"
import type { AfterSave } from "@/lib/ui/after-save"

type SaveState = { error?: string }
export type SaveDocumentAction = (
  next: AfterSave,
  prevState: SaveState,
  formData: FormData
) => Promise<SaveState>

/** The three ways to save a document from its preview (DP-10). One action does all three. */
export function useSaveDocument(save: SaveDocumentAction) {
  const [openState, open, openPending] = useActionState(save.bind(null, "open"), {})
  const [downloadState, download, downloadPending] = useActionState(save.bind(null, "download"), {})
  const [sendState, send, sendPending] = useActionState(save.bind(null, "send"), {})
  return {
    open: { action: open, pending: openPending },
    download: { action: download, pending: downloadPending },
    send: { action: send, pending: sendPending },
    error: useLatestError([openState.error, downloadState.error, sendState.error]),
  }
}

export type SaveDocument = ReturnType<typeof useSaveDocument>
