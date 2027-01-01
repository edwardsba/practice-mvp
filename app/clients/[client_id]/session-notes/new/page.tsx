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
import { loadDocumentPage } from "@/lib/documents/documents"
import { newDocumentPage } from "@/lib/documents/kinds"
import { isUuid } from "@/lib/is-uuid"
import { agreementNeededHref } from "@/lib/navigation/panel-url"
import { noteWaitsForAgreement } from "@/lib/onboarding/note-gate"
import { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import { loadSessionNoteForPractice, type SessionNoteRow } from "@/lib/session-notes/load"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { loadNewSessionNote } from "@/lib/session-notes/new-note"
import { asTyped } from "@/lib/ui/title-words"

async function savedHere(opens: string, id: string, practiceId: string) {
  if (opens !== id) return null
  const note = await loadSessionNoteForPractice(id, practiceId)
  const page = note ? await loadDocumentPage("session_note", id, practiceId) : null
  return note && page?.status === "draft" ? { note, page } : null
}

/** A blank session note (DP-12). Opening it creates nothing. */
export default async function NewSessionNotePage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ note_id?: string; appointment_id?: string }>
}) {
  const { client_id: clientId } = await params
  const { note_id: id, appointment_id: appointmentId = null } = await searchParams
  const context = await requirePractitionerContext()
  if (!isUuid(clientId) || (appointmentId && !isUuid(appointmentId))) notFound()

  // The id stays in the address, so reloading or coming back is the same note.
  const another = newSessionNoteHref(clientId, { appointmentId, id: randomUUID() })
  if (!isUuid(id)) redirect(another)

  const start = { id, clientId, appointmentId }
  const loaded = await loadNewSessionNote(context, start)
  if (!loaded) notFound()
  if ("usedUp" in loaded) redirect(another)

  // Once its first words are saved, the note stays here while it's written, so saving never
  // interrupts the typing. Any other note, or one that is finalised, opens on its own page.
  const saved = "opens" in loaded ? await savedHere(loaded.opens, id, context.practiceId) : null
  if ("opens" in loaded && !saved) redirect(`/session-notes/${loaded.opens}`)
  // The one place every new note comes through, however it was asked for (CP-14).
  if (!saved && (await noteWaitsForAgreement(clientId, id, context.practiceId))) {
    const under = appointmentId ? `/appointments/${appointmentId}` : `/clients/${clientId}/session-notes`
    redirect(agreementNeededHref(under, clientId, appointmentId))
  }
  const note = saved ? saved.note : (loaded as { note: SessionNoteRow }).note
  const page = saved ? saved.page : newDocumentPage("session_note", start)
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
          identifyingSearchKeys={["note_id", "appointment_id"]}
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
          listPage="/clients/[client_id]/session-notes/new"
          note={note}
          page={page}
          writing
          viewContext={await loadSessionNoteViewContext(note)}
          start={saved ? undefined : start}
          address={newSessionNoteHref(clientId, { appointmentId, id })}
          practiceId={context.practiceId}
        />
      </PageBody>
    </AppShell>
  )
}
