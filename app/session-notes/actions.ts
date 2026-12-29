"use server"

import { recordAudit, recordAuditOnce } from "@/lib/audit/record"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { and, asc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { sessionNotes } from "@/db/schema"
import { loadAppointmentForPractice } from "@/lib/appointments/load"
import { alreadyFinalised, changedSinceOpened, couldNot, enter } from "@/lib/ui/message-words"
import {
  todayDateString,
} from "@/lib/appointments/format"
import {
  loadPreSessionBatteryAppointmentRow,
  sendPreSessionBatteryForAppointment,
  type SendBatteryEmailResult,
} from "@/lib/appointments/prepare-battery-email"
import { requirePractitionerContext } from "@/lib/auth"
import { saveIntoDraft, type WrittenOn } from "@/lib/documents/start-version"
import { db } from "@/lib/db"
import { runDelete } from "@/lib/delete/run-delete"
import { documentPdfHref } from "@/lib/documents/kinds"
import {
  loadSessionNoteForPractice,
} from "@/lib/session-notes/load"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"

export async function createDraftSessionNote(
  clientId: string,
  appointmentId: string | null
) {
  const context = await requirePractitionerContext()

  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    throw new UserMessage("Client not found.")
  }

  let sessionDate = todayDateString()
  let sessionTime: string | null = null

  if (appointmentId) {
    const appointment = await loadAppointmentForPractice(
      appointmentId,
      context.practiceId
    )
    if (!appointment || appointment.clientId !== clientId) {
      throw new UserMessage("Appointment not found for this client.")
    }
    sessionDate = appointment.appointmentDate
    sessionTime = appointment.appointmentTime
  }

  let sessionNoteId: string

  await db.transaction(async (tx) => {
    const [note] = await tx
      .insert(sessionNotes)
      .values({
        clientId,
        practiceId: context.practiceId,
        practitionerProfileId: context.practitionerProfileId,
        appointmentId,
        sessionDate,
        sessionTime,
        practitionerNotes: null,
        status: "draft",
      })
      .returning({ sessionNoteId: sessionNotes.sessionNoteId })

    sessionNoteId = note.sessionNoteId

    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId,
      eventType: "session_note.created",
      entityType: "session_note",
      entityId: note.sessionNoteId,
    })
  })

  revalidatePath("/session-notes")
  revalidatePath(`/clients/${clientId}`)
  // NV-4: New → Save shows the new record.
  redirect(`/session-notes/${sessionNoteId!}`)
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
  const result = await runDelete({
    kind: "session_note",
    id: sessionNoteId,
    practiceId,
    unable: couldNot("delete", "the session note"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the session note") }
  }

  revalidatePath("/session-notes")
  if (result.clientId) {
    revalidatePath(`/clients/${result.clientId}`)
    revalidatePath(`/clients/${result.clientId}/session-notes`)
    redirect(`/clients/${result.clientId}`)
  }
  redirect("/session-notes")
}
