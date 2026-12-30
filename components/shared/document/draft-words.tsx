"use client"

import { useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { clearHistoryGuard, useUnsaved } from "@/components/shared/leaving"
import { DocumentPreview } from "@/components/shared/document/document-preview"
import { StatusLine } from "@/components/shared/messages"
import { formatTime } from "@/lib/dates/format"
import { documentHref, type DocumentPage } from "@/lib/documents/kinds"
import type { WrittenOn } from "@/lib/documents/start-version"
import { SAVE_DRAFT } from "@/lib/ui/button-words"
import { couldNot, draftSavedAt, SAVING } from "@/lib/ui/message-words"

/**
 * Saves the words of a document that is written on the page it's read on (DP-11).
 * `write` gets the words now, and the words the server may still hold from this page,
 * so it can refuse if they were changed somewhere else. A save that got no answer,
 * such as when a phone drops out, may or may not have been kept.
 *
 * Only Save draft saves. The first save on a finalised version starts its next
 * one, and the page moves there.
 */
export function useDraftWords<Words>(
  page: DocumentPage,
  words: Words,
  write: (on: WrittenOn, words: Words, known: Words[]) => Promise<{ error?: string; id?: string }>
) {
  const router = useRouter()
  const starts = page.status !== "draft" || page.isNew === true
  const known = useRef([words])
  const [saved, setSaved] = useState(words)
  /** A save got no answer, so what the server holds isn't known until one works. */
  const [unsure, setUnsure] = useState(false)
  const [saving, setSaving] = useState(false)
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  async function save(): Promise<void> {
    setSaving(true)
    setError(null)
    const result = await write({ id: page.id, starts }, words, known.current).catch((): { error?: string; id?: string } => {
      known.current = [...known.current, words]
      setUnsure(true)
      return { error: couldNot("save") }
    })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    known.current = [words]
    setSaved(words)
    setUnsure(false)
    setSavedAt(new Date())
    if (starts && result.id) {
      setMoving(true)
      await clearHistoryGuard()
      router.replace(documentHref(page.kind, page.clientId, result.id))
    }
  }

  /** Different words from the ones that are saved. */
  const changed = unsure || JSON.stringify(words) !== JSON.stringify(saved)
  useUnsaved(changed && !moving)

  return {
    save,
    saving,
    error,
    /** Something on the page isn't saved, or there is no draft yet. */
    unsaved: starts || changed,
    /** The first save moves the page to the draft, so nothing typed meanwhile could be kept. */
    locked: starts && (saving || moving),
    savedLine: savedAt && !error ? draftSavedAt(formatTime(savedAt)) : null,
  }
}

/** What is being written. It can't be typed in while the first save moves the page. */
export function DraftWordsBody({ locked, children }: { locked: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={locked} className="contents">
      {children}
    </fieldset>
  )
}

/**
 * Save draft while something isn't saved, then Preview PDF: the preview shows what
 * is saved, and never saves by itself. Cancel leaves without saving.
 */
export function DraftWordsRow({
  page,
  save,
  saving,
  error,
  unsaved,
  savedLine,
  cancelHref,
}: Omit<ReturnType<typeof useDraftWords>, "locked"> & {
  page: DocumentPage
  /** Where Cancel goes from a draft. From a finalised version it goes back to reading it. */
  cancelHref: string
}) {
  const back =
    page.status === "draft" ? cancelHref : documentHref(page.kind, page.clientId, page.id)
  return (
    <div className="no-print space-y-2">
      <ButtonRow
        pending={saving}
        error={error}
        main={
          unsaved ? (
            <Button
              kind="main"
              type="button"
              pending={saving}
              pendingWords={SAVING}
              onClick={() => void save()}
            >
              {SAVE_DRAFT}
            </Button>
          ) : (
            <DocumentPreview place="row" page={page} />
          )
        }
        secondary={
          <Button kind="secondary" href={back}>
            Cancel
          </Button>
        }
      />
      {savedLine && !unsaved ? <StatusLine>{savedLine}</StatusLine> : null}
    </div>
  )
}
