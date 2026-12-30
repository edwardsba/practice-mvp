"use server"

import { recordAudit, recordAuditOnce } from "@/lib/audit/record"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { and, asc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { sessionNotes } from "@/db/schema"
import { alreadyFinalised, changedSinceOpened, couldNot, enter } from "@/lib/ui/message-words"
import {
  loadPreSessionBatteryAppointmentRow,
  sendPreSessionBatteryForAppointment,
  type SendBatteryEmailResult,
} from "@/lib/appointments/prepare-battery-email"
import { requirePractitionerContext } from "@/lib/auth"
import { saveIntoDraft, type WrittenOn } from "@/lib/documents/start-version"
import { db } from "@/lib/db"
import { deleteDraft } from "@/lib/delete/delete-draft"
import { documentPdfHref } from "@/lib/documents/kinds"
import { isUuid } from "@/lib/is-uuid"
import { saveTogether } from "@/lib/save-together"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import type { NewNote } from "@/lib/session-notes/new-note"
import { startSessionNote } from "@/lib/session-notes/start-note"

/**
 * The first save of a new note creates it, with its words, in one step (DP-12). A save
 * that is tried again, because a phone lost the answer, finds the note it made.
 */
export async function saveNewSessionNote(
  start: NewNote,
  notes: string,
  known: string[]
): Promise<UpdateSessionNoteNotesState> {
  const context = await requirePractitionerContext()
  if (!isUuid(start.id)) return { error: couldNot("save", "the notes") }
  let created: boolean
  try {
    created = await saveTogether((tx) => startSessionNote(tx, context, start, notes.trim() || null))
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the notes")) }
  }
  if (!created) return updateSessionNoteNotes({ id: start.id, starts: false }, notes, known)
  revalidatePath("/session-notes", "layout")
  revalidatePath(`/clients/${start.clientId}`, "layout")
  return { id: start.id }
}

export type UpdateSessionNoteNotesState = {
  error?: string
  /** The draft the words were saved in. */
  id?: string
}

export async function updateSessionNoteNotes(
  on: WrittenOn,
  notes: string,
  /** The words the server may hold from this page. Anything else was saved somewhere else. */
  known: string[]
): Promise<UpdateSessionNoteNotesState> {
  const context = await requirePractitionerContext()

  try {
    const draft = await saveIntoDraft(context, "session_note", on, async (tx, { id, clientId }) => {
      const mine = and(
        eq(sessionNotes.sessionNoteId, id),
        eq(sessionNotes.practiceId, context.practiceId),
        // A deleted draft keeps its status.
        eq(sessionNotes.isActive, true)
      )
      const [stored] = await tx
        .select({ words: sessionNotes.practitionerNotes })
        .from(sessionNotes)
        .where(mine)
        .for("update")
      if (!stored) throw new UserMessage("Session note not found.")
      const held = (stored.words ?? "").trim()
      if (!known.some((words) => words.trim() === held)) {
        throw new UserMessage(changedSinceOpened("session note"))
      }
      const [saved] = await tx
        .update(sessionNotes)
        .set({
          practitionerNotes: notes.trim() || null,
          updatedAt: new Date(),
        })
        .where(and(mine, eq(sessionNotes.status, "draft")))
        .returning({ id: sessionNotes.sessionNoteId })
      if (!saved) throw new UserMessage(alreadyFinalised("session note"))
      // One sitting counts once.
      await recordAuditOnce(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId,
        eventType: "session_note.updated",
        entityType: "session_note",
        entityId: id,
      })
    })
    // So Back shows these words, not the ones the page first opened with.
    revalidatePath("/session-notes", "layout")
    revalidatePath(`/clients/${draft.clientId}`, "layout")
    return { id: draft.id }
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the notes")) }
  }
}

export type UpdateSessionNoteDateTimeState = {
  error?: string
}

export async function updateSessionNoteDateTime(
  sessionNoteId: string,
  sessionDate: string,
  sessionTime: string | null
): Promise<UpdateSessionNoteDateTimeState> {
  const context = await requirePractitionerContext()

  const note = await loadSessionNoteForPractice(sessionNoteId, context.practiceId)
  if (!note) {
    return { error: "Session note not found." }
  }
  if (note.status === "finalised") {
    return { error: "This session note has been finalised." }
  }
  if (!sessionDate) {
    return { error: enter("a session date") }
  }

  try {
    await db.transaction(async (tx) => {
      const [saved] = await tx
        .update(sessionNotes)
        .set({
          sessionDate,
          sessionTime,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(sessionNotes.sessionNoteId, sessionNoteId),
            eq(sessionNotes.practiceId, context.practiceId),
            eq(sessionNotes.status, "draft")
          )
        )
        .returning({ id: sessionNotes.sessionNoteId })
      if (!saved) throw new UserMessage("This session note has been finalised.")

      await recordAudit(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId: note.clientId,
        eventType: "session_note.updated",
        entityType: "session_note",
        entityId: sessionNoteId,
      })
    })
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the session date and time")) }
  }

  revalidatePath(`/session-notes/${sessionNoteId}`)
  return {}
}

export type ExportSessionNotesState = {
  error?: string
  links?: { sessionNoteId: string; sessionDate: string; url: string }[]
}

export async function exportSessionNotePdfs(
  clientId: string,
  _prevState: ExportSessionNotesState
): Promise<ExportSessionNotesState> {
  const context = await requirePractitionerContext()

  const notes = await db
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      sessionDate: sessionNotes.sessionDate,
    })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.clientId, clientId),
        eq(sessionNotes.practiceId, context.practiceId),
        eq(sessionNotes.status, "finalised"),
        eq(sessionNotes.isActive, true),
        eq(sessionNotes.isCurrentVersion, true)
      )
    )
    .orderBy(asc(sessionNotes.sessionDate))

  if (notes.length === 0) {
    return { error: "No finalised session notes found for this client." }
  }

  // Each link is the note's own download, so every one is recorded.
  const links = notes.map((note) => ({
    ...note,
    url: documentPdfHref("session_note", note.sessionNoteId),
  }))

  return { links }
}

export async function resendPreSessionBattery(
  appointmentId: string
): Promise<SendBatteryEmailResult> {
  const context = await requirePractitionerContext()
  const row = await loadPreSessionBatteryAppointmentRow(appointmentId, context.practiceId)
  if (!row) {
    return { status: "failed", error: "Appointment not found." }
  }
  return sendPreSessionBatteryForAppointment(row, { userId: context.userId })
}

export async function deleteSessionNote(
  sessionNoteId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  return deleteDraft("session_note", sessionNoteId, practiceId)
}
