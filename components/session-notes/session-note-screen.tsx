import { deleteSessionNote } from "@/app/session-notes/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { LastSessionNote } from "@/components/session-notes/last-session-note"
import { SessionNoteAssessments } from "@/components/session-notes/session-note-assessments"
import { SessionNoteDetails } from "@/components/session-notes/session-note-details"
import { SessionNoteEditorPanel } from "@/components/session-notes/session-note-editor-panel"
import { SessionNotePlans } from "@/components/session-notes/session-note-plans"
import { DocumentNotices, PreviousVersions } from "@/components/shared/document"
import type { DocumentPage } from "@/lib/documents/kinds"
import { panelHref } from "@/lib/navigation/panel-url"
import { loadNoteBefore, type SessionNoteRow } from "@/lib/session-notes/load"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import type { NewNote } from "@/lib/session-notes/new-note"

/**
 * A session note, to read or to write (DP-11). What is written comes first, on every
 * screen (DP-14). A new one is the same page before anything is saved (DP-12), so the
 * two can't drift apart.
 */
export async function SessionNoteScreen({
  listPage,
  address,
  note,
  page,
  writing,
  viewContext,
  start,
  practiceId,
}: {
  listPage: "/session-notes/[session_note_id]" | "/clients/[client_id]/session-notes/new"
  /** Where this page is, for a side panel to open over it. */
  address: string
  note: SessionNoteRow
  page: DocumentPage
  writing: boolean
  viewContext: SessionNoteViewContext
  /** Nothing is saved yet: the first save, or an assessment, creates it. */
  start?: NewNote
  practiceId: string
}) {
  const { sessionNoteId, clientId } = note
  // A new or changed result belongs to the version being worked on, never an older one. Once
  // something has changed, this view is out of date, so results are added after Edit.
  const takesResults = writing || (page.status === "finalised" && !page.draftId)
  const last = writing ? await loadNoteBefore(note) : null
  const [path, query] = address.split("?") as [string, string?]

  return (
    <>
      <DocumentNotices page={page} writing={writing} />

      <SessionNoteEditorPanel
        // Cancel drops the words that weren't saved.
        key={`${sessionNoteId} ${writing}`}
        page={page}
        writing={writing}
        start={start}
        initialNotes={note.practitionerNotes ?? ""}
        cancelHref={`/clients/${clientId}/session-notes`}
        lastNote={last ? <LastSessionNote id={last.sessionNoteId} date={last.sessionDate} /> : null}
        rightColumn={
          <>
            <SessionNoteAssessments
              listPage={listPage}
              address={address}
              clientId={clientId}
              context={viewContext}
              takesResults={takesResults}
              note={{ id: sessionNoteId, newNote: start && { appointmentId: start.appointmentId } }}
            />
            <SessionNotePlans listPage={listPage} clientId={clientId} context={viewContext} />
            <SessionNoteDetails
              note={note}
              page={page}
              nextAppointment={viewContext.nextAppointment ?? null}
              addAppointmentHref={panelHref(path, "new-appointment", { start: { client_id: clientId }, current: query })}
              canResend={page.status === "draft" && viewContext.assessments.some((item) => !item.assessmentResultId)}
            />
            <PreviousVersions
              page={listPage}
              kind="session_note"
              clientId={clientId}
              versions={page.otherVersions}
            />
          </>
        }
        deleteSection={
          start ? null : (
            <EntityDeleteSection
              kind="session_note"
              id={sessionNoteId}
              deleteAction={deleteSessionNote.bind(null, sessionNoteId, practiceId)}
            />
          )
        }
      />
    </>
  )
}
