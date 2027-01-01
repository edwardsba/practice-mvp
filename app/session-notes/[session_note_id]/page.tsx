import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { SessionNoteScreen } from "@/components/session-notes/session-note-screen"
import { DocumentBadge } from "@/components/shared/document"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday } from "@/lib/dates/format"
import { loadDocumentPage } from "@/lib/documents/documents"
import { isWriting } from "@/lib/documents/kinds"
import { frozenSessionNote } from "@/lib/documents/rules"
import { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { asTyped } from "@/lib/ui/title-words"

export default async function SessionNoteViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ session_note_id: string }>
  searchParams: Promise<{ edit?: string }>
}) {
  const { session_note_id: sessionNoteId } = await params
  const context = await requirePractitionerContext()

  const note = await loadSessionNoteForPractice(
    sessionNoteId,
    context.practiceId,
  )

  if (!note) {
    notFound()
  }

  const page = await loadDocumentPage("session_note", sessionNoteId, context.practiceId)
  if (!page) {
    notFound()
  }

  const writing = isWriting(page, (await searchParams).edit)
  // A finalised note shows the results it was finalised with. After Edit it shows today's, as its draft will.
  const viewContext =
    (writing ? null : frozenSessionNote(note.frozenJson)) ?? (await loadSessionNoteViewContext(note))
  recordView(context, {
    clientId: note.clientId,
    eventType: "session_note.viewed",
    entityType: "session_note",
    entityId: sessionNoteId,
  })

  return (
    <AppShell>
      <PageBody page="/session-notes/[session_note_id]">
        <PageHeader
          page="/session-notes/[session_note_id]"
          data={{ clientId: note.clientId, sessionNoteId, sessionNoteDate: note.sessionDate }}
          kicker="Session note"
          title={asTyped(clientNameOnScreen({
            firstName: note.clientFirstName,
            preferredName: note.clientPreferredName,
            lastName: note.clientLastName,
          }))}
          summary={formatDateWithWeekday(note.sessionDate)}
          badge={<DocumentBadge page={page} />}
        />
        <SessionNoteScreen
          listPage="/session-notes/[session_note_id]"
          address={`/session-notes/${sessionNoteId}${writing && page.status !== "draft" ? "?edit=1" : ""}`}
          note={note}
          page={page}
          writing={writing}
          viewContext={viewContext}
          practiceId={context.practiceId}
        />
      </PageBody>
    </AppShell>
  )
}
