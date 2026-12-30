import "server-only"

import { and, eq, ne } from "drizzle-orm"

import { appointments, clients, sessionNotes } from "@/db/schema"
import { todayDateString } from "@/lib/appointments/format"
import type { SignedIn } from "@/lib/audit/record-opened"
import { db } from "@/lib/db"
import type { SaveTx } from "@/lib/save-together"
import { psqStatusOf, type SessionNoteRow } from "@/lib/session-notes/load"

/** A note that is being started. Its id is chosen before anything is saved. */
export type NewNote = { id: string; clientId: string; appointmentId: string | null }

/** The one note an appointment has already. */
export async function noteOfAppointment(
  tx: Pick<SaveTx, "select">,
  { id, appointmentId }: NewNote,
  practiceId: string
): Promise<string | null> {
  if (!appointmentId) return null
  const [note] = await tx
    .select({ id: sessionNotes.sessionNoteId })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.appointmentId, appointmentId),
        eq(sessionNotes.practiceId, practiceId),
        eq(sessionNotes.isActive, true),
        eq(sessionNotes.isCurrentVersion, true),
        ne(sessionNotes.sessionNoteId, id)
      )
    )
    .limit(1)
  return note?.id ?? null
}

/**
 * What a new note's page shows, before anything is saved (DP-12): the same things a
 * saved one shows. `opens`: there is a note already, so that one opens instead.
 */
export async function loadNewSessionNote(
  context: SignedIn & { practitionerProfileId: string },
  start: NewNote
): Promise<{ note: SessionNoteRow } | { opens: string } | { usedUp: true } | null> {
  const { practiceId } = context
  const [client] = await db
    .select({
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
      clientPreferredName: clients.preferredName,
      clientDateOfBirth: clients.dateOfBirth,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, start.clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  if (!client) return null

  const [saved] = await db
    .select({ shown: sessionNotes.isActive, clientId: sessionNotes.clientId })
    .from(sessionNotes)
    .where(and(eq(sessionNotes.sessionNoteId, start.id), eq(sessionNotes.practiceId, practiceId)))
    .limit(1)
  if (saved) return saved.shown && saved.clientId === start.clientId ? { opens: start.id } : { usedUp: true }

  const [appointment] = start.appointmentId
    ? await db
        .select({
          date: appointments.appointmentDate,
          time: appointments.appointmentTime,
          preSessionBatterySentAt: appointments.preSessionBatterySentAt,
          psqBatteryStatus: psqStatusOf(appointments.appointmentId),
        })
        .from(appointments)
        .where(
          and(
            eq(appointments.appointmentId, start.appointmentId),
            eq(appointments.clientId, start.clientId),
            eq(appointments.practiceId, practiceId)
          )
        )
        .limit(1)
    : []
  if (start.appointmentId && !appointment) return null
  const other = await noteOfAppointment(db, start, practiceId)
  if (other) return { opens: other }

  return {
    note: {
      ...client,
      sessionNoteId: start.id,
      clientId: start.clientId,
      practiceId,
      practitionerProfileId: context.practitionerProfileId,
      appointmentId: start.appointmentId,
      batteryInstanceId: null,
      sessionDate: appointment?.date ?? todayDateString(),
      sessionTime: appointment?.time ?? null,
      practitionerNotes: null,
      status: "draft",
      finalisedAt: null,
      frozenJson: null,
      pdfStoragePath: null,
      versionNumber: 1,
      previousVersionId: null,
      preSessionBatterySentAt: appointment?.preSessionBatterySentAt ?? null,
      psqBatteryStatus: appointment?.psqBatteryStatus ?? null,
    },
  }
}
