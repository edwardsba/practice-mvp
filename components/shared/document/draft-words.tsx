"use client"

import { useRef, useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { DocumentPreview } from "@/components/shared/document/document-preview"
import { StatusLine } from "@/components/shared/messages"
import { formatTime } from "@/lib/dates/format"
import type { DocumentPage } from "@/lib/documents/kinds"
import { SAVE_DRAFT } from "@/lib/ui/button-words"
import { couldNot, draftSavedAt, SAVING } from "@/lib/ui/message-words"


/**
 * Saves the words of a document that is written on the page it's read on (DP-11).
 * `write` gets the words now, and the words the server may still hold from this page,
 * so it can refuse if they were changed somewhere else. A save that got no answer,
 * such as when a phone drops out, may or may not have been kept.
 */
export function useDraftWords<Words>(
  words: Words,
  write: (words: Words, known: Words[]) => Promise<{ error?: string }>
) {
  const known = useRef([words])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  /** True when everything on the page is saved. */
  async function save(): Promise<boolean> {
    setSaving(true)
    setError(null)
    const result = await write(words, known.current).catch(() => {
      known.current = [...known.current, words]
      return { error: couldNot("save") }
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return false
    }
    known.current = [words]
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
