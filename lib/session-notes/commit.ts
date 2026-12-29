import { eq } from "drizzle-orm"

import { assessmentInstances } from "@/db/schema"
import { db } from "@/lib/db"

type DbClient = typeof db
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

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
