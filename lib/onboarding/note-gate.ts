import "server-only"

import { clientNeedsAgreement } from "@/lib/agreement/load"
import { wasRecorded } from "@/lib/audit/record"
import { db } from "@/lib/db"

/** A new note waits for the agreement, unless this very note was started without it (CP-14). */
export async function noteWaitsForAgreement(
  clientId: string,
  noteId: string,
  practiceId: string
): Promise<boolean> {
  if (!(await clientNeedsAgreement(clientId, practiceId))) return false
  return !(await wasRecorded(db, {
    practiceId,
    clientId,
    entityId: noteId,
    eventType: "session_note.started_without_agreement",
  }))
}
