import { and, asc, desc, eq, gt, notInArray, or, sql, type SQL } from "drizzle-orm"
import type { AnyPgColumn } from "drizzle-orm/pg-core"

import { appointments, clients, practices, sessionNotes } from "@/db/schema"
import type { SessionNoteFilter } from "@/lib/session-notes/constants"
import { db } from "@/lib/db"
import { rowsAsked, rowsInAll, searchIn, type ListAsk } from "@/lib/lists/search"

/**
 * One questionnaire of a battery is back when the appointment has a result for it, whether
 * from the first email or from one sent again on its own.
 */
const isBack = (instanceId: SQL) => sql`EXISTS (
                SELECT 1
                FROM assessment_instances asked
                JOIN assessment_instances done
                  ON done.assessment_definition_id = asked.assessment_definition_id
                  AND done.appointment_id = asked.appointment_id
                JOIN assessment_results r ON r.assessment_instance_id = done.assessment_instance_id
                WHERE asked.assessment_instance_id = ${instanceId}
              )`

/** Where the pre-session questionnaire of an appointment is up to. */
export const psqStatusOf = (appointmentId: AnyPgColumn) =>
  sql<string | null>`(
    SELECT
      CASE
        WHEN EXISTS (
          SELECT 1
          FROM battery_instances bi
          JOIN assessment_instances ai ON bi.phq9_instance_id = ai.assessment_instance_id
          WHERE ai.appointment_id = ${appointmentId}
          AND (
            bi.status = 'submitted'
            OR (
              ${isBack(sql`bi.phq9_instance_id`)}
              AND ${isBack(sql`bi.gad7_instance_id`)}
              AND (bi.btp_instance_id IS NULL OR ${isBack(sql`bi.btp_instance_id`)})
              AND (bi.assist_instance_id IS NULL OR ${isBack(sql`bi.assist_instance_id`)})
            )
          )
        ) THEN 'submitted'
        ELSE (
          SELECT bi2.status
          FROM battery_instances bi2
          JOIN assessment_instances ai2 ON bi2.phq9_instance_id = ai2.assessment_instance_id
          WHERE ai2.appointment_id = ${appointmentId}
          ORDER BY bi2.created_at DESC
          LIMIT 1
        )
      END
  )`

export async function loadSessionNotesForPractice(
  practiceId: string,
  filter: SessionNoteFilter = "all",
  clientId?: string,
  ask?: ListAsk
) {
  const conditions = [
    eq(sessionNotes.practiceId, practiceId),
    eq(sessionNotes.isActive, true),
    eq(sessionNotes.isCurrentVersion, true),
  ]

  if (filter === "draft") {
    conditions.push(eq(sessionNotes.status, "draft"))
  } else if (filter === "finalised") {
    conditions.push(eq(sessionNotes.status, "finalised"))
  }

  if (clientId) {
    conditions.push(eq(sessionNotes.clientId, clientId))
  }

  return db
    .select({
      rowsInAll,
      sessionNoteId: sessionNotes.sessionNoteId,
      clientId: sessionNotes.clientId,
      sessionDate: sessionNotes.sessionDate,
      sessionTime: sessionNotes.sessionTime,
      status: sessionNotes.status,
      pdfStoragePath: sessionNotes.pdfStoragePath,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      preSessionBatterySentAt: appointments.preSessionBatterySentAt,
      psqBatteryStatus: psqStatusOf(sessionNotes.appointmentId).as("psq_battery_status"),
      asqCompleted: sql<boolean>`EXISTS (
        SELECT 1
        FROM assessment_instances ai
        JOIN assessment_definitions ad
          ON ai.assessment_definition_id = ad.assessment_definition_id
        JOIN assessment_results ar
          ON ar.assessment_instance_id = ai.assessment_instance_id
        WHERE ai.session_note_id = ${sessionNotes.sessionNoteId}
        AND ad.assessment_code = 'ASQ'
      )`.as("asq_completed"),
    })
    .from(sessionNotes)
    .innerJoin(clients, eq(sessionNotes.clientId, clients.clientId))
    .leftJoin(appointments, eq(sessionNotes.appointmentId, appointments.appointmentId))
    .where(and(...conditions, searchIn(ask?.search, clients.firstName, clients.preferredName, clients.lastName)))
    .orderBy(desc(sessionNotes.sessionDate), desc(sessionNotes.sessionTime), desc(sessionNotes.sessionNoteId))
    .limit(rowsAsked(ask))
}

export async function loadSessionNoteForPractice(
  sessionNoteId: string,
  practiceId: string
) {
  const [row] = await db
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      clientId: sessionNotes.clientId,
      practiceId: sessionNotes.practiceId,
      practitionerProfileId: sessionNotes.practitionerProfileId,
      appointmentId: sessionNotes.appointmentId,
      batteryInstanceId: sessionNotes.batteryInstanceId,
      sessionDate: sessionNotes.sessionDate,
      sessionTime: sessionNotes.sessionTime,
      practitionerNotes: sessionNotes.practitionerNotes,
      status: sessionNotes.status,
      finalisedAt: sessionNotes.finalisedAt,
      frozenJson: sessionNotes.frozenJson,
      pdfStoragePath: sessionNotes.pdfStoragePath,
      versionNumber: sessionNotes.versionNumber,
      previousVersionId: sessionNotes.previousVersionId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      clientDateOfBirth: clients.dateOfBirth,
      preSessionBatterySentAt: appointments.preSessionBatterySentAt,
      psqBatteryStatus: psqStatusOf(sessionNotes.appointmentId).as("psq_battery_status"),
    })
    .from(sessionNotes)
    .innerJoin(clients, eq(sessionNotes.clientId, clients.clientId))
    .leftJoin(
      appointments,
      eq(sessionNotes.appointmentId, appointments.appointmentId)
    )
    .where(
      and(
        eq(sessionNotes.sessionNoteId, sessionNoteId),
        eq(sessionNotes.practiceId, practiceId),
        eq(sessionNotes.isActive, true)
      )
    )
    .limit(1)

  return row ?? null
}

/** A note as its page and its PDF read it. */
export type SessionNoteRow = NonNullable<Awaited<ReturnType<typeof loadSessionNoteForPractice>>>

export async function loadSessionNoteForAppointment(
  appointmentId: string,
  practiceId: string
) {
  const [row] = await db
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      status: sessionNotes.status,
    })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.appointmentId, appointmentId),
        eq(sessionNotes.practiceId, practiceId),
        eq(sessionNotes.isActive, true),
        eq(sessionNotes.isCurrentVersion, true)
      )
    )
    .limit(1)

  return row ?? null
}

export async function loadLatestSessionNoteForClient(
  clientId: string,
  practiceId: string
) {
  const [row] = await db
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      sessionDate: sessionNotes.sessionDate,
      status: sessionNotes.status,
    })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.clientId, clientId),
        eq(sessionNotes.practiceId, practiceId),
        eq(sessionNotes.isActive, true),
        eq(sessionNotes.isCurrentVersion, true)
      )
    )
    .orderBy(desc(sessionNotes.sessionDate), desc(sessionNotes.sessionTime))
    .limit(1)

  return row ?? null
}

/** The last note with anything written in it, from before this session. Which note it is, never its words. */
export async function loadNoteBefore(
  note: Pick<SessionNoteRow, "sessionNoteId" | "clientId" | "practiceId" | "sessionDate" | "sessionTime" | "previousVersionId">
) {
  const when = sql`(${sessionNotes.sessionDate}, coalesce(${sessionNotes.sessionTime}, '00:00'))`
  const [row] = await db
    .select({ sessionNoteId: sessionNotes.sessionNoteId, sessionDate: sessionNotes.sessionDate })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.clientId, note.clientId),
        eq(sessionNotes.practiceId, note.practiceId),
        eq(sessionNotes.isActive, true),
        eq(sessionNotes.isCurrentVersion, true),
        notInArray(sessionNotes.sessionNoteId, [note.sessionNoteId, note.previousVersionId ?? note.sessionNoteId]),
        sql`btrim(coalesce(${sessionNotes.practitionerNotes}, '')) <> ''`,
        sql`${when} < (${note.sessionDate}::date, coalesce(${note.sessionTime}::time, '23:59'))`
      )
    )
    .orderBy(desc(sessionNotes.sessionDate), desc(sessionNotes.sessionTime))
    .limit(1)
  return row ?? null
}

export async function loadNextAppointmentAfterSession(
  clientId: string,
  practiceId: string,
  sessionDate: string,
  sessionTime: string | null
) {
  const timeValue = sessionTime ?? "00:00:00"

  const [row] = await db
    .select({
      appointmentId: appointments.appointmentId,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      location: appointments.location,
      mode: appointments.mode,
      practiceAddress: practices.address,
      practiceLocationNickname: practices.locationNickname,
      practiceName: practices.practiceName,
    })
    .from(appointments)
    .leftJoin(practices, eq(appointments.practiceId, practices.practiceId))
    .where(
      and(
        eq(appointments.clientId, clientId),
        eq(appointments.practiceId, practiceId),
        or(
          gt(appointments.appointmentDate, sessionDate),
          and(
            eq(appointments.appointmentDate, sessionDate),
            gt(appointments.appointmentTime, timeValue)
          )
        )
      )
    )
    .orderBy(asc(appointments.appointmentDate), asc(appointments.appointmentTime))
    .limit(1)

  return row ?? null
}
