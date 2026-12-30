import "server-only"

import { and, eq } from "drizzle-orm"

import { appointments, clients, sessionNotes } from "@/db/schema"
import { todayDateString } from "@/lib/appointments/format"
import { recordAudit } from "@/lib/audit/record"
import type { SignedIn } from "@/lib/audit/record-opened"
import type { SaveTx } from "@/lib/save-together"
import { noteOfAppointment, type NewNote } from "@/lib/session-notes/new-note"
import { UserMessage } from "@/lib/ui/user-message"

/**
 * The only thing that creates a session note (DP-12): its first save, or saving an
 * assessment that was started from it. False when it was created already, so a save
 * that is tried again never makes a second one.
 */
export async function startSessionNote(
  tx: SaveTx,
  context: SignedIn & { practitionerProfileId: string },
  start: NewNote,
  words: string | null
): Promise<boolean> {
  const { practiceId, userId, practitionerProfileId } = context
  const [client] = await tx
    .select({ id: clients.clientId })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, start.clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  if (!client) throw new UserMessage("Client not found.")

  let sessionDate = todayDateString()
  let sessionTime: string | null = null
  if (start.appointmentId) {
    // Two saves for one appointment wait for each other here.
    const [appointment] = await tx
      .select({ date: appointments.appointmentDate, time: appointments.appointmentTime })
      .from(appointments)
      .where(
        and(
          eq(appointments.appointmentId, start.appointmentId),
          eq(appointments.clientId, start.clientId),
          eq(appointments.practiceId, practiceId)
        )
      )
      .for("update")
    if (!appointment) throw new UserMessage("Appointment not found for this client.")
    if (await noteOfAppointment(tx, start, practiceId)) {
      throw new UserMessage("This appointment already has a session note. Open it from the appointment.")
    }
    sessionDate = appointment.date
    sessionTime = appointment.time
  }

  const [created] = await tx
    .insert(sessionNotes)
    .values({
      sessionNoteId: start.id,
      clientId: start.clientId,
      practiceId,
      practitionerProfileId,
      appointmentId: start.appointmentId,
      sessionDate,
      sessionTime,
      practitionerNotes: words,
      status: "draft",
    })
    .onConflictDoNothing({ target: sessionNotes.sessionNoteId })
    .returning({ id: sessionNotes.sessionNoteId })
  if (!created) return false
  await recordAudit(tx, {
    practiceId,
    userId,
    clientId: start.clientId,
    eventType: "session_note.created",
    entityType: "session_note",
    entityId: start.id,
  })
  return true
}
