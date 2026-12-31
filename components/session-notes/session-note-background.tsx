import { CardCornerLink } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"

/** New information that belongs in the client's Background is put there, not in the note. */
export function SessionNoteBackground({ href }: { href: string }) {
  return (
    <SectionCard title={SESSION_NOTE_WORDS.background} corner={<CardCornerLink href={href}>Open</CardCornerLink>}>
      <p className="text-sm text-muted-foreground">Changes save to the client’s background, not to this note.</p>
    </SectionCard>
  )
}
