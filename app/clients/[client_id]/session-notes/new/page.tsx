import { randomUUID } from "node:crypto"

import { notFound, redirect } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { SessionNoteScreen } from "@/components/session-notes/session-note-screen"
import { DocumentBadge } from "@/components/shared/document"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday } from "@/lib/dates/format"
import { newDocumentPage } from "@/lib/documents/kinds"
import { isUuid } from "@/lib/is-uuid"
import { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { loadNewSessionNote } from "@/lib/session-notes/new-note"

/** A blank session note (DP-12). Opening it creates nothing. */
export default async function NewSessionNotePage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ id?: string; appointment_id?: string }>
}) {
  const { client_id: clientId } = await params
  const { id, appointment_id: appointmentId = null } = await searchParams
  const context = await requirePractitionerContext()
  if (!isUuid(clientId) || (appointmentId && !isUuid(appointmentId))) notFound()

  // The id stays in the address, so reloading or coming back is the same note.
  const another = newSessionNoteHref(clientId, { appointmentId, id: randomUUID() })
  if (!isUuid(id)) redirect(another)

  const start = { id, clientId, appointmentId }
  const loaded = await loadNewSessionNote(context, start)
  if (!loaded) notFound()
  if ("opens" in loaded) redirect(`/session-notes/${loaded.opens}`)
  if ("usedUp" in loaded) redirect(another)

  const { note } = loaded
  const page = newDocumentPage("session_note", start)
  // Results from before the session show here already, so opening it is recorded.
  recordView(context, {
    eventType: "session_note.viewed",
    entityType: "session_note",
    entityId: id,
    clientId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/session-notes/new">
        <PageHeader
          page="/clients/[client_id]/session-notes/new"
          data={{ clientId: note.clientId }}
          identifyingSearchKeys={["id", "appointment_id"]}
          kicker="Session note"
          title={clientNameOnScreen({
            firstName: note.clientFirstName,
            preferredName: note.clientPreferredName,
            lastName: note.clientLastName,
          })}
          summary={formatDateWithWeekday(note.sessionDate)}
          badge={<DocumentBadge page={page} />}
        />
        <SessionNoteScreen
          listPage="/clients/[client_id]/session-notes/new"
          note={note}
          page={page}
          writing
          viewContext={await loadSessionNoteViewContext(note)}
          start={start}
          practiceId={context.practiceId}
        />
      </PageBody>
    </AppShell>
  )
}
