"use client"

import { useRef, useState } from "react"

import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { LongTextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardCornerButton } from "@/components/shared/card-corner"
import { DocumentCorner } from "@/components/shared/document"
import { DraftWordsBody } from "@/components/shared/document/draft-words"
import { FullSizeView } from "@/components/shared/full-size"
import { SectionCard } from "@/components/shared/section-card"
import type { DocumentPage } from "@/lib/documents/kinds"

export function SessionNotesEditor({
  page,
  notes,
  onNotesChange,
  readOnly,
  locked,
}: {
  page: DocumentPage
  notes: string
  onNotesChange: (value: string) => void
  readOnly: boolean
  /** The first save is moving the page to its draft. */
  locked: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const openButtonRef = useRef<HTMLButtonElement | null>(null)

  const sharedFieldProps = {
    label: SESSION_NOTE_WORDS.notes,
    hideLabel: true as const,
    value: notes,
    onChange: onNotesChange,
    readOnly,
    placeholder: "Start typing session notes…",
  }

  return (
    <>
      <SectionCard
        title={SESSION_NOTE_WORDS.notes}
        corner={
          !readOnly ? (
            <CardCornerButton
              buttonRef={openButtonRef}
              onClick={() => setExpanded(true)}
            >
              Full screen
            </CardCornerButton>
          ) : (
            <DocumentCorner page={page} />
          )
        }
      >
        {expanded ? (
          <p className="text-sm text-muted-foreground">
            Notes are open in fullscreen.
          </p>
        ) : (
          <DraftWordsBody locked={locked}>
            <LongTextField
              id="session-notes-inline"
              {...sharedFieldProps}
              fullHeight="inline"
            />
          </DraftWordsBody>
        )}
      </SectionCard>

      {expanded ? (
        <FullSizeView
          title={SESSION_NOTE_WORDS.notes}
          onClose={() => setExpanded(false)}
          returnFocusRef={openButtonRef}
          footer={
            <ButtonRow
              main={
                <Button kind="main" type="button" onClick={() => setExpanded(false)}>
                  Done
                </Button>
              }
            />
          }
        >
          <DraftWordsBody locked={locked}>
            <LongTextField
              id="session-notes-expanded"
              {...sharedFieldProps}
              autoFocus
              fullHeight="expanded"
            />
          </DraftWordsBody>
        </FullSizeView>
      ) : null}
    </>
  )
}
