"use client"

import { useRef, useState } from "react"

import { BackgroundPanel } from "@/components/client-background/background-panel"
import { CardCornerButton } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"

/** New information that belongs in the client's Background is put there, not in the note. */
export function SessionNoteBackground({ clientId }: { clientId: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement | null>(null)
  return (
    <SectionCard
      title={SESSION_NOTE_WORDS.background}
      corner={
        <CardCornerButton buttonRef={button} onClick={() => setOpen(true)}>
          Open
        </CardCornerButton>
      }
    >
      <p className="text-sm text-muted-foreground">Changes save to the client’s background, not to this note.</p>
      {open ? (
        <BackgroundPanel
          clientId={clientId}
          title={SESSION_NOTE_WORDS.background}
          onClose={() => setOpen(false)}
          returnFocusRef={button}
        />
      ) : null}
    </SectionCard>
  )
}
