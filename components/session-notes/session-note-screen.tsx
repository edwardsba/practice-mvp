import { deleteSessionNote } from "@/app/session-notes/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { LastSessionNote } from "@/components/session-notes/last-session-note"
import {
  SessionNoteMentalStatus,
  SessionNoteMood,
  SessionNoteRisk,
  SessionNoteTreatmentPlan,
} from "@/components/session-notes/session-note-assessments"
import { SessionNoteBackground } from "@/components/session-notes/session-note-background"
import { SessionNoteDetails } from "@/components/session-notes/session-note-details"
import { SessionNoteEditorPanel } from "@/components/session-notes/session-note-editor-panel"
import { SessionNoteQuestionnaires } from "@/components/session-notes/session-note-questionnaires"
import { DocumentNotices, PreviousVersions } from "@/components/shared/document"
import type { DocumentPage } from "@/lib/documents/kinds"
import { addAssessmentHref, backgroundPanelHref, panelHref } from "@/lib/navigation/panel-url"
import { loadNoteBefore, type SessionNoteRow } from "@/lib/session-notes/load"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import type { NewNote } from "@/lib/session-notes/new-note"

/**
 * A session note, to read or to write (DP-11). One column on every screen, in the order
 * of a session: Mood, Treatment plan, Risk, Mental status, Notes, Details (DP-14). A new
 * one is the same page before anything is saved (DP-12), so the two can't drift apart.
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
  const addHref = takesResults
    ? (preselect: readonly string[] = []) =>
        addAssessmentHref(path, clientId, {
          preselect,
          note: { id: sessionNoteId, newNote: start && { appointmentId: start.appointmentId } },
          current: query,
        })
    : undefined
  const assessments = { listPage, clientId, context: viewContext, addHref }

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
        before={
          <>
            <SessionNoteQuestionnaires context={viewContext} addHref={addHref} />
            <SessionNoteMood {...assessments} />
            <SessionNoteTreatmentPlan {...assessments} />
            <SessionNoteRisk {...assessments} />
            <SessionNoteMentalStatus {...assessments} />
          </>
        }
        after={
          <>
            {writing ? <SessionNoteBackground href={backgroundPanelHref(path, clientId, query)} /> : null}
            {last ? <LastSessionNote id={last.sessionNoteId} date={last.sessionDate} /> : null}
            <SessionNoteDetails
              listPage={listPage}
              note={note}
              page={page}
              practiceId={practiceId}
              address={address}
              nextAppointment={viewContext.nextAppointment ?? null}
              addAppointmentHref={
                writing
                  ? panelHref(path, "new-appointment", { start: { client_id: clientId }, current: query })
                  : undefined
              }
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
