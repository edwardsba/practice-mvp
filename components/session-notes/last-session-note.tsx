"use client"

import { useState } from "react"

import { readSessionNote } from "@/app/session-notes/actions"
import { DetailList, LongTextValue, ValueLink } from "@/components/shared/details"
import { ActionWithMessage, StatusLine } from "@/components/shared/messages"
import { FoldingCard } from "@/components/shared/section-card"
import { formatDateWithWeekday } from "@/lib/dates/format"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { couldNot, LOADING } from "@/lib/ui/message-words"

/**
 * Last session's note, to read while writing this one. Its words are fetched when it is
 * opened, never before, so a note nobody looked at isn't sent or recorded as read (PV-6).
 */
export function LastSessionNote({ id, date }: { id: string; date: string }) {
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function change(next: boolean) {
    setOpen(next)
    if (!next || words !== null) return
    setError(null)
    const read = await readSessionNote(id).catch(() => null)
    if (read) setWords(read.words)
    else setError(couldNot("open", "the note"))
  }

  return (
    <FoldingCard
      page="/session-notes/[session_note_id]"
      title={SESSION_NOTE_WORDS.last}
      summary={formatDateWithWeekday(date)}
      open={open}
      onOpenChange={(next) => void change(next)}
    >
      {error ? (
        <ActionWithMessage error={error} />
      ) : !open && words === null ? null : words === null ? (
        <StatusLine>{LOADING}</StatusLine>
      ) : (
        <>
          <DetailList>
            <LongTextValue>{words}</LongTextValue>
          </DetailList>
          <p className="text-sm">
            <ValueLink href={`/session-notes/${id}`}>Open this note</ValueLink>
          </p>
        </>
      )}
    </FoldingCard>
  )
}
