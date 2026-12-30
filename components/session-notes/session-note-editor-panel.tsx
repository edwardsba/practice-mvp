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
  rightColumn: ReactNode
  deleteSection: ReactNode
}) {
  const [notes, setNotes] = useState(initialNotes)
  const { locked, ...draft } = useDraftWords(page, notes, (on, now, known) =>
    start ? saveNewSessionNote(start, now, known) : updateSessionNoteNotes(on, now, known)
  )

  return (
    <>
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="order-2 lg:order-1">
          <SectionCards>
            <SessionNotesEditor
              locked={locked}
              notes={notes}
              onNotesChange={setNotes}
              readOnly={!writing}
            />
          </SectionCards>
        </div>

        <div className="order-1 lg:order-2">
          <SectionCards>{rightColumn}</SectionCards>
        </div>
      </div>

      {writing ? (
        <div className="mt-6">
          <DraftWordsRow {...draft} page={page} cancelHref={cancelHref} />
        </div>
      ) : null}

      <div className="no-print mt-6">{deleteSection}</div>
    </>
  )
}
