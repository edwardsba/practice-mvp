"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { usePageMove, useUnsaved } from "@/components/shared/leaving"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { DocumentPreview } from "@/components/shared/document/document-preview"
import { StatusLine } from "@/components/shared/messages"
import { formatTime } from "@/lib/dates/format"
import { documentHref, type DocumentPage } from "@/lib/documents/kinds"
import type { WrittenOn } from "@/lib/documents/start-version"
import { SAVE_DRAFT } from "@/lib/ui/button-words"
import { couldNot, draftSavedAt, SAVING } from "@/lib/ui/message-words"

/** A draft is saved this long after the last letter, and at least this often while typing goes on. */
export const SAVE_AFTER_MS = 2_000
const SAVE_AT_LEAST_MS = 15_000
/** When a save got no answer, such as when a phone drops out. */
const TRY_AGAIN_MS = 10_000

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Saves the words of a document that is written on the page it's read on (DP-11).
 * `write` gets the words now, and the words the server may still hold from this page,
 * so it can refuse if they were changed somewhere else. A save that got no answer,
 * such as when a phone drops out, may or may not have been kept.
 *
 * A draft saves itself (DP-14). A finalised version never does: its first Save draft
 * starts the next version, and the page moves there.
 */
export function useDraftWords<Words>(
  page: DocumentPage,
  words: Words,
  write: (on: WrittenOn, words: Words, known: Words[]) => Promise<{ error?: string; id?: string }>,
  /** A new document with nothing in it yet isn't worth creating (DP-12). */
  worthSaving = true
) {
  const move = usePageMove()
  const startsVersion = page.status !== "draft"
  const [created, setCreated] = useState(false)
  const starts = startsVersion || (page.isNew === true && !created)
  const known = useRef([words])
  const latest = useRef({ words, starts, write })
  const running = useRef<Promise<boolean> | null>(null)
  /** What the server holds, as far as this page knows. */
  const held = useRef(words)
  const [saved, setSaved] = useState(words)
  /** A save got no answer, so what the server holds isn't known until one works. */
  const [unsure, setUnsure] = useState(false)
  const [saving, setSaving] = useState(false)
  /** Words the server said no to. Trying them again by itself would only say so again. */
  const [refused, setRefused] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  useEffect(() => {
    latest.current = { words, starts, write }
  })

  async function saveOnce(): Promise<boolean> {
    const now = latest.current
    setSaving(true)
    let answered = true
    const result = await now
      .write({ id: page.id, starts: now.starts }, now.words, known.current)
      .catch((): { error?: string; id?: string } => {
        answered = false
        known.current = [...known.current, now.words]
        return { error: couldNot("save") }
      })
    setSaving(false)
    setUnsure(!answered)
    setRefused(result.error && answered ? JSON.stringify(now.words) : null)
    if (result.error) {
      setError(result.error)
      return false
    }
    known.current = [now.words]
    held.current = now.words
    setSaved(now.words)
    setError(null)
    setSavedAt(new Date())
    if (startsVersion && result.id) {
      setMoving(true)
      await move.instead(documentHref(page.kind, page.clientId, result.id))
    } else if (now.starts) {
      setCreated(true)
      latest.current = { ...latest.current, starts: false }
    }
    return true
  }

  /** One save at a time. A second press waits for the first. */
  function save(): Promise<boolean> {
    running.current ??= saveOnce().finally(() => {
      running.current = null
    })
    return running.current
  }

  /** Everything typed so far is saved, or it says it couldn't be. */
  async function saveAll(): Promise<boolean> {
    if (running.current && !(await running.current)) return false
    while (latest.current.starts || known.current.length > 1 || !same(latest.current.words, held.current)) {
      if (!(await save())) return false
    }
    return true
  }

  /** Different words from the ones that are saved. */
  const changed = unsure || !same(words, saved)
  const savesItself = !startsVersion && worthSaving
  useUnsaved(changed && !moving, savesItself ? saveAll : undefined)

  const changedSince = useRef<number | null>(null)
  const wordsNow = JSON.stringify(words)
  useEffect(() => {
    if (!changed) changedSince.current = null
    if (!savesItself || !changed || saving || refused === wordsNow) return
    changedSince.current ??= Date.now()
    const most = Math.max(0, changedSince.current + SAVE_AT_LEAST_MS - Date.now())
    const timer = window.setTimeout(() => void save(), unsure ? TRY_AGAIN_MS : Math.min(SAVE_AFTER_MS, most))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` reads what is latest when it runs.
  }, [savesItself, changed, saving, unsure, refused, wordsNow])

  useEffect(() => {
    if (!savesItself || !changed) return
    // The phone is locked, or another app is opened: there may be no later.
    const leaving = () => {
      if (document.visibilityState === "hidden") void save()
    }
    document.addEventListener("visibilitychange", leaving)
    return () => document.removeEventListener("visibilitychange", leaving)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above.
  }, [savesItself, changed])

  return {
    save,
    saveAll,
    saving,
    error,
    /** Save draft is the button: there is no draft yet, or saving it by itself didn't work. */
    needsSave: starts || Boolean(error),
    /** The first save of a new version moves the page, so nothing typed meanwhile could be kept. */
    locked: startsVersion && (saving || moving),
    savedLine: error || starts ? null : changed ? SAVING : savedAt ? draftSavedAt(formatTime(savedAt)) : null,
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
 * A draft: Close and Preview PDF, and when it was last saved. The preview shows what is
 * saved, so it waits for that. Before there is a draft, Save draft makes one; Cancel on a
 * finalised version goes back to reading it.
 */
export function DraftWordsRow({
  page,
  save,
  saveAll,
  saving,
  error,
  needsSave,
  savedLine,
  cancelHref,
}: Omit<ReturnType<typeof useDraftWords>, "locked"> & {
  page: DocumentPage
  /** Where Close goes from a draft. From a finalised version Cancel goes back to reading it. */
  cancelHref: string
}) {
  const isDraft = page.status === "draft"
  return (
    <div className="no-print space-y-3">
      {savedLine ? <StatusLine>{savedLine}</StatusLine> : null}
      <ButtonRow
        pending={needsSave && saving}
        error={error}
        main={
          needsSave ? (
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
            <DocumentPreview place="row" page={page} before={saveAll} />
          )
        }
        secondary={
          <Button kind="secondary" href={isDraft ? cancelHref : documentHref(page.kind, page.clientId, page.id)}>
            {isDraft ? "Close" : "Cancel"}
          </Button>
        }
      />
    </div>
  )
}
