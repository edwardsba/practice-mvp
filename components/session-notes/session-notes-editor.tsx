"use client"

import { useState } from "react"

import { LongTextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardCornerButton } from "@/components/shared/card-corner"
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
            <CardCornerButton onClick={() => setExpanded(true)}>
              Expand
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
        <div className="no-print fixed inset-0 z-50 flex flex-col gap-3 bg-background p-4 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium">Practitioner notes</p>
            <ButtonRow
              main={
                <Button kind="main" type="button" onClick={() => setExpanded(false)}>
                  Done
                </Button>
              }
            />
          </div>
          <LongTextField
            id="session-notes-expanded"
            {...sharedFieldProps}
            autoFocus
            fullHeight="expanded"
          />
        </div>
      ) : null}
    </>
  )
}
