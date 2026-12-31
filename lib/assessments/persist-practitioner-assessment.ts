import { recordAudit } from "@/lib/audit/record"
import { InternalError } from "@/lib/ui/user-message"
import "server-only"

import { eq } from "drizzle-orm"

import {
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
} from "@/db/schema"
import { createBtpInstanceElements } from "@/lib/assessments/btp"
import type { FormResponseRow } from "@/lib/assessments/form-rules"
import type { LoadedFormDefinition } from "@/lib/assessments/load-form-definition"
import type { ScoreAssessmentResult } from "@/lib/assessments/scoring/score-assessment"
import type { db } from "@/lib/db"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type PersistNewPractitionerAssessmentInput = {
  definition: Pick<LoadedFormDefinition, "assessmentDefinitionId" | "elementIdByKey">
  /** Questions written for this client alone, stored with this assessment (AS-10). */
  ownQuestions?: string[] | null
  clientId: string
  practiceId: string
  practitionerProfileId: string
  userId: string
  sessionNoteId: string | null
  assessmentDate: Date
  rows: FormResponseRow[]
  scored: ScoreAssessmentResult | null
  now?: Date
}

export type PersistEditPractitionerAssessmentInput = {
  definition: Pick<LoadedFormDefinition, "elementIdByKey">
  instanceId: string
  clientId: string
  practiceId: string
  userId: string
  assessmentDate: Date
  rows: FormResponseRow[]
  scored: ScoreAssessmentResult | null
  now?: Date
}

/**
 * Shared transaction write for a new practitioner assessment instance, its
 * responses, result, and audit events. Used by the shared assessment form and
 * by interview section 15 (Current stressors, Round ST.2).
 */
export async function persistNewPractitionerAssessmentInTx(
  tx: Tx,
  input: PersistNewPractitionerAssessmentInput
): Promise<{ assessmentInstanceId: string; assessmentResultId: string }> {
  const now = input.now ?? new Date()

  const [instance] = await tx
    .insert(assessmentInstances)
    .values({
      assessmentDefinitionId: input.definition.assessmentDefinitionId,
      clientId: input.clientId,
      practiceId: input.practiceId,
      practitionerProfileId: input.practitionerProfileId,
      sessionNoteId: input.sessionNoteId,
      status: "submitted",
      submittedAt: now,
    })
    .returning({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
    })

  const own = input.ownQuestions?.length
    ? await createBtpInstanceElements(
        instance.assessmentInstanceId,
        input.ownQuestions,
        input.definition.assessmentDefinitionId,
        tx
      )
    : null
  const elementIdByKey = own
    ? Object.fromEntries(own.items.map((item) => [item.elementKey, item.elementId]))
    : input.definition.elementIdByKey

  if (input.rows.length > 0) {
    await tx.insert(assessmentResponses).values(
      input.rows.map((row) => {
        const elementId = elementIdByKey[row.elementKey]
        if (!elementId) {
          throw new InternalError(`Missing element id for ${row.elementKey}`)
        }
        return {
          assessmentInstanceId: instance.assessmentInstanceId,
          assessmentElementId: elementId,
          clientId: input.clientId,
          practiceId: input.practiceId,
          responseValue: row.responseValue,
          scoreValue: row.scoreValue,
          responseOrder: row.responseOrder,
        }
      })
    )
  }

  if (input.scored) {
    const [result] = await tx
      .insert(assessmentResults)
      .values({
        assessmentInstanceId: instance.assessmentInstanceId,
        clientId: input.clientId,
        practiceId: input.practiceId,
        score: input.scored.score,
        severity: input.scored.severity,
        structuredScoreJson: input.scored.structuredScoreJson,
        assessmentDate: input.assessmentDate,
      })
      .returning({
        assessmentResultId: assessmentResults.assessmentResultId,
      })

    await recordAudit(tx, {
      practiceId: input.practiceId,
      userId: input.userId,
      clientId: input.clientId,
      eventType: "assessment.submitted",
      entityType: "assessment_instance",
      entityId: instance.assessmentInstanceId,
    })

    await recordAudit(tx, {
      practiceId: input.practiceId,
      userId: input.userId,
      clientId: input.clientId,
      eventType: "assessment_result.scored",
      entityType: "assessment_result",
      entityId: result.assessmentResultId,
    })

    return {
      assessmentInstanceId: instance.assessmentInstanceId,
      assessmentResultId: result.assessmentResultId,
    }
  }

  const [result] = await tx
    .insert(assessmentResults)
    .values({
      assessmentInstanceId: instance.assessmentInstanceId,
      clientId: input.clientId,
      practiceId: input.practiceId,
      score: null,
      severity: null,
      status: "completed",
      assessmentDate: input.assessmentDate,
    })
    .returning({
      assessmentResultId: assessmentResults.assessmentResultId,
    })

  await recordAudit(tx, {
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: input.clientId,
    eventType: "assessment.submitted",
    entityType: "assessment_instance",
    entityId: instance.assessmentInstanceId,
  })

  return {
    assessmentInstanceId: instance.assessmentInstanceId,
    assessmentResultId: result.assessmentResultId,
  }
}

/**
 * Shared transaction update for an existing practitioner assessment instance,
 * replacing its responses, updating its result date/score, and writing audit.
 */
export async function persistEditPractitionerAssessmentInTx(
  tx: Tx,
  input: PersistEditPractitionerAssessmentInput
): Promise<{ assessmentResultId: string | null }> {
  const now = input.now ?? new Date()

  await tx
    .delete(assessmentResponses)
    .where(eq(assessmentResponses.assessmentInstanceId, input.instanceId))

  if (input.rows.length > 0) {
    await tx.insert(assessmentResponses).values(
      input.rows.map((row) => {
        const elementId = input.definition.elementIdByKey[row.elementKey]
        if (!elementId) {
          throw new InternalError(`Missing element id for ${row.elementKey}`)
        }
        return {
          assessmentInstanceId: input.instanceId,
          assessmentElementId: elementId,
          clientId: input.clientId,
          practiceId: input.practiceId,
          responseValue: row.responseValue,
          scoreValue: row.scoreValue,
          responseOrder: row.responseOrder,
        }
      })
    )
  }

  let resultId: string | null = null
  if (input.scored) {
    const [result] = await tx
      .update(assessmentResults)
      .set({
        score: input.scored.score,
        severity: input.scored.severity,
        structuredScoreJson: input.scored.structuredScoreJson,
        assessmentDate: input.assessmentDate,
      })
      .where(eq(assessmentResults.assessmentInstanceId, input.instanceId))
      .returning({
        assessmentResultId: assessmentResults.assessmentResultId,
      })
    resultId = result?.assessmentResultId ?? null
  } else {
    const [result] = await tx
      .update(assessmentResults)
      .set({ assessmentDate: input.assessmentDate })
      .where(eq(assessmentResults.assessmentInstanceId, input.instanceId))
      .returning({
        assessmentResultId: assessmentResults.assessmentResultId,
      })
    resultId = result?.assessmentResultId ?? null
  }

  await tx
    .update(assessmentInstances)
    .set({ updatedAt: now })
    .where(eq(assessmentInstances.assessmentInstanceId, input.instanceId))

  await recordAudit(tx, {
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: input.clientId,
    eventType: "assessment.updated",
    entityType: "assessment_instance",
    entityId: input.instanceId,
  })

  return { assessmentResultId: resultId }
}
