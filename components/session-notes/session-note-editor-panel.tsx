"use client"

import type { ReactNode } from "react"
import { useState } from "react"

import { saveNewSessionNote, updateSessionNoteNotes } from "@/app/session-notes/actions"
import { SessionNotesEditor } from "@/components/session-notes/session-notes-editor"
import { DraftWordsRow, useDraftWords } from "@/components/shared/document/draft-words"
import { SectionCards } from "@/components/shared/section-card"
import type { DocumentPage } from "@/lib/documents/kinds"
import type { NewNote } from "@/lib/session-notes/new-note"

export function SessionNoteEditorPanel({
  page,
  writing,
  start,
  initialNotes,
  cancelHref,
  lastNote,
  rightColumn,
  deleteSection,
}: {
  page: DocumentPage
  /** Open to write: a draft, or a finalised note after Edit. */
  writing: boolean
  /** A new note: the first save creates it (DP-12). */
  start?: NewNote
  initialNotes: string
  cancelHref: string
  /** Last session's note, above the one being written. */
  lastNote: ReactNode
  rightColumn: ReactNode
  deleteSection: ReactNode
}) {
  const [notes, setNotes] = useState(initialNotes)
  const { locked, ...draft } = useDraftWords(
    page,
    notes,
    (on, now, known) => (start && on.starts ? saveNewSessionNote(start, now, known) : updateSessionNoteNotes(on, now, known)),
    // Opening a new note, or a stray space, creates nothing (DP-12).
    !start || notes.trim() !== ""
  )

  return (
    <>
      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:gap-6">
        <SectionCards>
          {lastNote}
          <SessionNotesEditor
            page={page}
            locked={locked}
            notes={notes}
            onNotesChange={setNotes}
            readOnly={!writing}
          />
          {writing ? <DraftWordsRow {...draft} page={page} cancelHref={cancelHref} /> : null}
        </SectionCards>
        <SectionCards>{rightColumn}</SectionCards>
      </div>

      <div className="no-print mt-6">{deleteSection}</div>
    </>
  )
}
