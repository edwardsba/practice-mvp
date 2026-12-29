"use client"

import type { ReactNode } from "react"
import { useState } from "react"

import { updateSessionNoteNotes } from "@/app/session-notes/actions"
import { SessionNotesEditor } from "@/components/session-notes/session-notes-editor"
import { DraftWordsRow, useDraftWords } from "@/components/shared/document/draft-words"
import { SectionCards } from "@/components/shared/section-card"
import type { DocumentPage } from "@/lib/documents/kinds"

export function SessionNoteEditorPanel({
  page,
  initialNotes,
  cancelHref,
  rightColumn,
  deleteSection,
}: {
  page: DocumentPage
  initialNotes: string
  cancelHref: string
  rightColumn: ReactNode
  deleteSection: ReactNode
}) {
  const isDraft = page.status === "draft"
  const [notes, setNotes] = useState(initialNotes)
  const { save, saving, error, savedLine } = useDraftWords(notes, (now, before) =>
    updateSessionNoteNotes(page.id, now, before),
  )

  return (
    <>
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="order-2 lg:order-1">
          <SectionCards>
            <SessionNotesEditor
              notes={notes}
              onNotesChange={setNotes}
              readOnly={!isDraft}
            />
          </SectionCards>
        </div>

        <div className="order-1 lg:order-2">
          <SectionCards>{rightColumn}</SectionCards>
        </div>
      </div>

      {isDraft ? (
        <div className="mt-6">
          <DraftWordsRow
            page={page}
            save={save}
            saving={saving}
            error={error}
            savedLine={savedLine}
            cancelHref={cancelHref}
          />
        </div>
      ) : null}

      <div className="no-print mt-6">{deleteSection}</div>
    </>
  )
}
