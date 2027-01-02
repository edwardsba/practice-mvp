import { and, eq, gte, lt } from "drizzle-orm"

import { assessmentDefinitions, assessmentInstances, assessmentResults, clients } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { db } from "@/lib/db"

/**
 * The saving half of every imported result (AT-17): a SAGE-SR or a NetSCID-5 report. What a
 * report says is each tool's own. Where it is kept, and who may keep it, is decided here.
 */

export type ImportInto = { clientId: string; practiceId: string; practitionerProfileId: string; userId: string }

/** The client, if they are this practice's (PV-13), and the assessment the report belongs to. */
export async function findImportTarget(
  into: Pick<ImportInto, "clientId" | "practiceId">,
  assessmentCode: string
): Promise<{ definitionId: string } | { missing: "client" | "definition" }> {
  const [client] = await db
    .select({ clientId: clients.clientId })
    .from(clients)
    .where(and(eq(clients.clientId, into.clientId), eq(clients.practiceId, into.practiceId)))
    .limit(1)
  if (!client) return { missing: "client" }
  const [definition] = await db
    .select({ definitionId: assessmentDefinitions.assessmentDefinitionId })
    .from(assessmentDefinitions)
    .where(eq(assessmentDefinitions.assessmentCode, assessmentCode))
    .limit(1)
  return definition ?? { missing: "definition" }
}

/** The client's result for the same assessment on the same day, if there is one. */
export async function findImportedOnDay(
  into: Pick<ImportInto, "clientId" | "practiceId">,
  definitionId: string,
  day: Date
) {
  const [existing] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentResultId: assessmentResults.assessmentResultId,
      structuredScoreJson: assessmentResults.structuredScoreJson,
    })
    .from(assessmentInstances)
    .innerJoin(assessmentResults, eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId))
    .where(
      and(
        eq(assessmentInstances.clientId, into.clientId),
        eq(assessmentInstances.practiceId, into.practiceId),
        eq(assessmentInstances.assessmentDefinitionId, definitionId),
        gte(assessmentResults.assessmentDate, day),
        lt(assessmentResults.assessmentDate, new Date(day.getTime() + 24 * 60 * 60 * 1000))
      )
    )
    .limit(1)
  return existing ?? null
}

export async function saveImportedResult(
  into: ImportInto,
  result: {
    definitionId: string
    day: Date
    data: Record<string, unknown>
    eventType: "sage_sr.report_imported" | "netscid.report_imported"
  }
): Promise<string> {
  const { clientId, practiceId, practitionerProfileId, userId } = into
  return db.transaction(async (tx) => {
    const [instance] = await tx
      .insert(assessmentInstances)
      .values({
        assessmentDefinitionId: result.definitionId,
        clientId,
        practiceId,
        practitionerProfileId,
        status: "submitted",
        submittedAt: result.day,
      })
      .returning({ id: assessmentInstances.assessmentInstanceId })
    await tx.insert(assessmentResults).values({
      assessmentInstanceId: instance.id,
      clientId,
      practiceId,
      structuredScoreJson: result.data,
      assessmentDate: result.day,
      status: "scored",
    })
    await recordAudit(tx, {
      practiceId,
      userId,
      clientId,
      eventType: result.eventType,
      entityType: "assessment_instance",
      entityId: instance.id,
    })
    return instance.id
  })
}
