"use client"

import { useRef, useState } from "react"

import { LongTextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardCornerButton } from "@/components/shared/card-corner"
import { FullSizeView } from "@/components/shared/full-size"
import { SectionCard } from "@/components/shared/section-card"

export function SessionNotesEditor({
  notes,
  onNotesChange,
  readOnly,
}: {
  notes: string
  onNotesChange: (value: string) => void
  readOnly: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const openButtonRef = useRef<HTMLButtonElement | null>(null)

  const sharedFieldProps = {
    label: "Practitioner notes",
    hideLabel: true as const,
    value: notes,
    onChange: onNotesChange,
    readOnly,
    placeholder: "Start typing session notes…",
  }

  return (
    <>
      <SectionCard
        title="Practitioner notes"
        corner={
          !readOnly ? (
            <CardCornerButton
              buttonRef={openButtonRef}
              onClick={() => setExpanded(true)}
            >
              Full screen
            </CardCornerButton>
          ) : undefined
        }
      >
        {expanded ? (
          <p className="text-sm text-muted-foreground">
            Notes are open in fullscreen.
          </p>
        ) : (
          <LongTextField
            id="session-notes-inline"
            {...sharedFieldProps}
            fullHeight="inline"
          />
        )}
      </SectionCard>

      {expanded ? (
        <FullSizeView
          title="Practitioner notes"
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
          <LongTextField
            id="session-notes-expanded"
            {...sharedFieldProps}
            autoFocus
            fullHeight="expanded"
          />
        </FullSizeView>
      ) : null}
    </>
  )
}
