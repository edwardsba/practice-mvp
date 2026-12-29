"use client"

import { useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { DocumentPreview } from "@/components/shared/document/document-preview"
import { StatusLine } from "@/components/shared/messages"
import { formatTime } from "@/lib/dates/format"
import type { DocumentPage } from "@/lib/documents/kinds"
import { SAVE_DRAFT } from "@/lib/ui/button-words"
import { couldNot, draftSavedAt, SAVING } from "@/lib/ui/message-words"

type Save = () => Promise<{ error?: string }>

/** Saves the words of a document that is written on the page it's read on (DP-11). */
export function useDraftWords(write: Save) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  /** True when everything on the page is saved. */
  async function save(): Promise<boolean> {
    setSaving(true)
    setError(null)
    const result = await write().catch(() => ({ error: couldNot("save") }))
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    setSavedAt(new Date())
    return true
  }

  return {
    save,
    saving,
    error,
    savedLine: savedAt && !error ? draftSavedAt(formatTime(savedAt)) : null,
  }
}

/** Preview PDF saves first, so the preview always shows what is on the page. */
export function DraftWordsRow({
  page,
  save,
  saving,
  error,
  savedLine,
  cancelHref,
}: Omit<ReturnType<typeof useDraftWords>, "save"> & {
  page: DocumentPage
  save: () => Promise<boolean>
  cancelHref: string
}) {
  return (
    <div className="no-print space-y-2">
      <ButtonRow
        pending={saving}
        error={error}
        main={<DocumentPreview place="row" page={page} before={save} />}
        secondary={
          <>
            <Button kind="secondary" href={cancelHref}>
              Cancel
            </Button>
            <Button
              kind="secondary"
              type="button"
              pending={saving}
              pendingWords={SAVING}
              onClick={() => void save()}
            >
              {SAVE_DRAFT}
            </Button>
          </>
        }
      />
      {savedLine ? <StatusLine>{savedLine}</StatusLine> : null}
    </div>
  )
}
