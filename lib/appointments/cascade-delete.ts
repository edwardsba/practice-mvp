import { eq, inArray, or } from "drizzle-orm"

import {
  appointments,
  assessmentAccessLinks,
  clientLinkSessions,
  assessmentElements,
  assessmentInstances,
  assessmentOptions,
  assessmentResponses,
  assessmentResults,
  batteryInstances,
  communications,
  sessionNotes,
} from "@/db/schema"
import { db } from "@/lib/db"
import { InternalError } from "@/lib/ui/user-message"

type DbClient = typeof db
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
type CascadeExecutor = DbClient | DbTransaction

export type AppointmentCascadeSummary = {
  totalSessionNoteCount: number
  assessmentInstanceCount: number
}

/**
 * Gathers every ID that would need to be touched to fully remove this
 * appointment, scoped strictly to this one appointment — nothing here
 * reaches into other appointments or clients.
 *
 * This is built from the real foreign keys in the live database
 * (queried directly via information_schema — the Drizzle schema files
 * were found to be missing some real constraints), not assumed from
 * the schema files alone:
 *
 *   session_notes          -> appointments, battery_instances
 *   assessment_access_links -> assessment_instances, (self via next_access_link_id)
 *   assessment_elements     -> assessment_instances
 *   assessment_options      -> assessment_elements
 *   assessment_responses    -> assessment_instances
 *   assessment_results      -> assessment_instances
 *   battery_instances       -> assessment_instances (x4), assessment_access_links (x6)
 *   communications          -> assessment_access_links (kept, not deleted — see below)
 *   agreement_acceptances   -> assessment_instances (ON DELETE SET NULL; acceptance kept)
 *
 * Accepts either the plain db client (for a read-only summary) or an
 * open transaction (for the actual delete), since both expose the same
 * query builder shape.
 */
async function gatherCascadeIds(
  client: CascadeExecutor,
  appointmentId: string
) {
  const linkedSessionNotes = await client
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      isActive: sessionNotes.isActive,
      batteryInstanceId: sessionNotes.batteryInstanceId,
    })
    .from(sessionNotes)
    .where(eq(sessionNotes.appointmentId, appointmentId))

  const linkedAssessmentInstances = await client
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
    })
    .from(assessmentInstances)
    .where(eq(assessmentInstances.appointmentId, appointmentId))

  const assessmentInstanceIds = linkedAssessmentInstances.map(
    (row) => row.assessmentInstanceId
  )

  const linkedAssessmentElements = assessmentInstanceIds.length
    ? await client
        .select({ assessmentElementId: assessmentElements.assessmentElementId })
        .from(assessmentElements)
        .where(
          inArray(assessmentElements.assessmentInstanceId, assessmentInstanceIds)
        )
    : []
  const assessmentElementIds = linkedAssessmentElements.map(
    (row) => row.assessmentElementId
  )

  const accessLinksFromInstances = assessmentInstanceIds.length
    ? await client
        .select({
          assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
        })
        .from(assessmentAccessLinks)
        .where(
          inArray(assessmentAccessLinks.assessmentInstanceId, assessmentInstanceIds)
        )
    : []

  const batteryInstancesFromAssessments = assessmentInstanceIds.length
    ? await client
        .select({
          batteryInstanceId: batteryInstances.batteryInstanceId,
          phq9LinkId: batteryInstances.phq9LinkId,
          gad7LinkId: batteryInstances.gad7LinkId,
          btpLinkId: batteryInstances.btpLinkId,
          assistLinkId: batteryInstances.assistLinkId,
          firstLinkId: batteryInstances.firstLinkId,
          lastLinkId: batteryInstances.lastLinkId,
        })
        .from(batteryInstances)
        .where(
          or(
            inArray(batteryInstances.phq9InstanceId, assessmentInstanceIds),
            inArray(batteryInstances.gad7InstanceId, assessmentInstanceIds),
            inArray(batteryInstances.btpInstanceId, assessmentInstanceIds),
            inArray(batteryInstances.assistInstanceId, assessmentInstanceIds)
          )
        )
    : []

  const batteryInstanceIds = Array.from(
    new Set([
      ...batteryInstancesFromAssessments.map((row) => row.batteryInstanceId),
      ...linkedSessionNotes
        .map((row) => row.batteryInstanceId)
        .filter((id): id is string => Boolean(id)),
    ])
  )

  const linkIdsFromBatteries = batteryInstancesFromAssessments.flatMap((row) =>
    [
      row.phq9LinkId,
      row.gad7LinkId,
      row.btpLinkId,
      row.assistLinkId,
      row.firstLinkId,
      row.lastLinkId,
    ].filter((id): id is string => Boolean(id))
  )

  const assessmentAccessLinkIds = Array.from(
    new Set([
      ...accessLinksFromInstances.map((row) => row.assessmentAccessLinkId),
      ...linkIdsFromBatteries,
    ])
  )

  return {
    sessionNoteIds: linkedSessionNotes.map((row) => row.sessionNoteId),
    totalSessionNoteCount: linkedSessionNotes.filter((row) => row.isActive).length,
    assessmentInstanceIds,
    assessmentElementIds,
    assessmentAccessLinkIds,
    batteryInstanceIds,
  }
}

/**
 * Read-only summary for the delete confirmation UI — what would this
 * delete take with it?
 */
export async function getAppointmentCascadeSummary(
  appointmentId: string,
  practiceId: string,
  executor: CascadeExecutor = db
): Promise<AppointmentCascadeSummary> {
  void practiceId
  const ids = await gatherCascadeIds(executor, appointmentId)
  return {
    totalSessionNoteCount: ids.totalSessionNoteCount,
    assessmentInstanceCount: ids.assessmentInstanceIds.length,
  }
}

/**
 * Performs the actual cascade delete inside an open transaction, in an
 * order verified against the real foreign keys in the live database:
 *
 *   1. Detach communications from the access links about to be deleted
 *      (communications is real sent-email history — it's kept, just
 *      un-linked, not deleted).
 *   2. Clear assessment_access_links' self-referencing next_access_link_id
 *      for any link in or pointing into the set about to be deleted.
 *   3. assessment_options (children of assessment_elements)
 *   4. assessment_elements (children of assessment_instances)
 *   5. assessment_responses, assessment_results (children of assessment_instances)
 *   6. session_notes a person had deleted: unlinked and kept
 *   7. battery_instances (references assessment_instances AND
 *      assessment_access_links — safe now that session_notes is gone)
 *   8. client_link_sessions for those links, then assessment_access_links
 *      (references assessment_instances — safe now that battery_instances
 *      and communications no longer point to it)
 *   9. assessment_instances (parent of everything above)
 *   10. appointments (the root — safe now that everything pointing at it is gone)
 *
 * An appointment with a session note never gets here: the delete rule refuses,
 * and so does this (Ben, 29 Dec 2026).
 */
export async function cascadeDeleteAppointment(
  tx: CascadeExecutor,
  appointmentId: string,
  practiceId: string
) {
  void practiceId
  const ids = await gatherCascadeIds(tx, appointmentId)
  // The delete rule has already refused. This is the last guard (DP-11).
  if (ids.totalSessionNoteCount > 0) {
    throw new InternalError("An appointment with session notes can't be deleted")
  }

  if (ids.assessmentAccessLinkIds.length) {
    await tx
      .update(communications)
      .set({ assessmentAccessLinkId: null })
      .where(
        inArray(communications.assessmentAccessLinkId, ids.assessmentAccessLinkIds)
      )

    await tx
      .update(assessmentAccessLinks)
      .set({ nextAccessLinkId: null })
      .where(
        inArray(assessmentAccessLinks.nextAccessLinkId, ids.assessmentAccessLinkIds)
      )
  }

  if (ids.assessmentElementIds.length) {
    await tx
      .delete(assessmentOptions)
      .where(inArray(assessmentOptions.assessmentElementId, ids.assessmentElementIds))
    await tx
      .delete(assessmentElements)
      .where(inArray(assessmentElements.assessmentElementId, ids.assessmentElementIds))
  }

  if (ids.assessmentInstanceIds.length) {
    await tx
      .delete(assessmentResponses)
      .where(
        inArray(assessmentResponses.assessmentInstanceId, ids.assessmentInstanceIds)
      )
    await tx
      .delete(assessmentResults)
      .where(
        inArray(assessmentResults.assessmentInstanceId, ids.assessmentInstanceIds)
      )
  }

  // Only drafts a person deleted are left by now. They stay hidden, not erased.
  if (ids.sessionNoteIds.length) {
    await tx
      .update(sessionNotes)
      .set({ appointmentId: null, batteryInstanceId: null })
      .where(inArray(sessionNotes.sessionNoteId, ids.sessionNoteIds))
  }

  if (ids.batteryInstanceIds.length) {
    await tx
      .delete(batteryInstances)
      .where(inArray(batteryInstances.batteryInstanceId, ids.batteryInstanceIds))
  }

  if (ids.assessmentAccessLinkIds.length) {
    await tx
      .delete(clientLinkSessions)
      .where(
        inArray(
          clientLinkSessions.entryAccessLinkId,
          ids.assessmentAccessLinkIds
        )
      )

    await tx
      .delete(assessmentAccessLinks)
      .where(
        inArray(
          assessmentAccessLinks.assessmentAccessLinkId,
          ids.assessmentAccessLinkIds
        )
      )
  }

  if (ids.assessmentInstanceIds.length) {
    await tx
      .delete(assessmentInstances)
      .where(
        inArray(assessmentInstances.assessmentInstanceId, ids.assessmentInstanceIds)
      )
  }

  await tx.delete(appointments).where(eq(appointments.appointmentId, appointmentId))
}
