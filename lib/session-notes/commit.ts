import { eq } from "drizzle-orm"

import { assessmentInstances, sessionNotes } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { db } from "@/lib/db"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { UserMessage } from "@/lib/ui/user-message"

type DbClient = typeof db
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Forks a new draft version from a finalised session note.
 *
 * Copies the editable content across as a starting point (session date/
 * time, appointment link, battery instance link, practitioner notes) but
 * intentionally does NOT copy status/finalisedAt/pdfStoragePath — the new
 * row starts life as a fresh draft.
 *
 * Repoints any MSE/ASQ (assessment_instances) linked to the previous
 * version onto the new one, in the same transaction as the fork itself.
 * This happens at fork time, not finalise time: isCurrentVersion already
 * moves to the new draft the moment it's created, so "current" has
 * already shifted before finalise — delaying the repoint would just
 * leave the draft's MSE/ASQ view empty while it's being edited, with no
 * real safety benefit.
 */
export async function createSessionNoteVersion({
  previousVersionId,
  practiceId,
  userId,
}: {
  previousVersionId: string
  practiceId: string
  userId: string
}): Promise<{ sessionNoteId: string }> {
  const previous = await loadSessionNoteForPractice(previousVersionId, practiceId)
  if (!previous) {
    throw new UserMessage("Session note not found.")
  }
  if (previous.status !== "finalised") {
    throw new UserMessage("Only a finalised session note can be versioned.")
  }

  const nextVersion = (await getVersionNumber(previousVersionId)) + 1

  let newSessionNoteId!: string

  await db.transaction(async (tx) => {
    await tx
      .update(sessionNotes)
      .set({ isCurrentVersion: false, updatedAt: new Date() })
      .where(eq(sessionNotes.sessionNoteId, previousVersionId))

    const [inserted] = await tx
      .insert(sessionNotes)
      .values({
        clientId: previous.clientId,
        practiceId,
        practitionerProfileId: previous.practitionerProfileId,
        appointmentId: previous.appointmentId,
        batteryInstanceId: previous.batteryInstanceId,
        sessionDate: previous.sessionDate,
        sessionTime: previous.sessionTime,
        practitionerNotes: previous.practitionerNotes,
        status: "draft",
        versionNumber: nextVersion,
        isCurrentVersion: true,
        previousVersionId,
      })
      .returning({ sessionNoteId: sessionNotes.sessionNoteId })

    newSessionNoteId = inserted.sessionNoteId

    await repointAssessmentInstancesToNewVersion({
      fromSessionNoteId: previousVersionId,
      toSessionNoteId: inserted.sessionNoteId,
      client: tx,
    })

    await recordAudit(tx, {
      practiceId,
      userId,
      clientId: previous.clientId,
      eventType: "session_note.version_created",
      entityType: "session_note",
      entityId: inserted.sessionNoteId,
    })
  })

  return { sessionNoteId: newSessionNoteId }
}

/**
 * Moves MSE/ASQ assessment_instances from one session note version to another.
 * Creating a version moves them onto the draft. Deleting that draft moves them
 * back, including any assessment started on the draft itself.
 */
export async function repointAssessmentInstancesToNewVersion({
  fromSessionNoteId,
  toSessionNoteId,
  client = db,
}: {
  fromSessionNoteId: string
  toSessionNoteId: string
  client?: DbClient | DbTransaction
}): Promise<void> {
  await client
    .update(assessmentInstances)
    .set({ sessionNoteId: toSessionNoteId, updatedAt: new Date() })
    .where(eq(assessmentInstances.sessionNoteId, fromSessionNoteId))
}

async function getVersionNumber(sessionNoteId: string): Promise<number> {
  const [row] = await db
    .select({ versionNumber: sessionNotes.versionNumber })
    .from(sessionNotes)
    .where(eq(sessionNotes.sessionNoteId, sessionNoteId))
    .limit(1)

  return row?.versionNumber ?? 1
}
