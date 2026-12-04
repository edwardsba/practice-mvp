import "server-only"

import { and, asc, desc, eq, inArray } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
} from "@/db/schema"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import {
  answersFromResponseRows,
  type FormAnswers,
} from "@/lib/assessments/form-rules"
import {
  STRESSORS_COMPARISON_MAX_COLUMNS,
  type StressorsResultSnapshot,
} from "@/lib/assessments/stressors-summary"
import { db } from "@/lib/db"

export type LoadedStressorsResult = {
  assessmentResultId: string
  assessmentInstanceId: string
  assessmentDate: Date
  answers: FormAnswers
}

async function loadAnswersByInstanceId(
  clientId: string,
  practiceId: string,
  instanceIds: string[]
): Promise<Map<string, FormAnswers>> {
  const map = new Map<string, FormAnswers>()
  if (instanceIds.length === 0) return map

  const responseRows = await db
    .select({
      assessmentInstanceId: assessmentResponses.assessmentInstanceId,
      elementKey: assessmentElements.elementKey,
      responseValue: assessmentResponses.responseValue,
      responseOrder: assessmentResponses.responseOrder,
    })
    .from(assessmentResponses)
    .innerJoin(
      assessmentElements,
      eq(
        assessmentResponses.assessmentElementId,
        assessmentElements.assessmentElementId
      )
    )
    .where(
      and(
        inArray(assessmentResponses.assessmentInstanceId, instanceIds),
        eq(assessmentResponses.clientId, clientId),
        eq(assessmentResponses.practiceId, practiceId)
      )
    )
    .orderBy(
      asc(assessmentElements.displayOrder),
      asc(assessmentResponses.responseOrder)
    )

  const grouped = new Map<
    string,
    Array<{
      elementKey: string
      responseValue: string
      responseOrder: number | null
    }>
  >()

  for (const row of responseRows) {
    const list = grouped.get(row.assessmentInstanceId) ?? []
    list.push({
      elementKey: row.elementKey,
      responseValue: row.responseValue,
      responseOrder: row.responseOrder,
    })
    grouped.set(row.assessmentInstanceId, list)
  }

  for (const instanceId of instanceIds) {
    map.set(instanceId, answersFromResponseRows(grouped.get(instanceId) ?? []))
  }

  return map
}

/**
 * Load the latest STRESSORS assessment result and its answers for a client.
 * Practice-scoped and client-scoped.
 */
export async function loadLatestStressorsResult(
  clientId: string,
  practiceId: string
): Promise<LoadedStressorsResult | null> {
  const [row] = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
      assessmentDate: assessmentResults.assessmentDate,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .where(
      and(
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, STRESSORS_ASSESSMENT_CODE)
      )
    )
    .orderBy(
      desc(assessmentResults.assessmentDate),
      desc(assessmentResults.createdAt)
    )
    .limit(1)

  if (!row) return null

  const answersByInstance = await loadAnswersByInstanceId(clientId, practiceId, [
    row.assessmentInstanceId,
  ])

  return {
    assessmentResultId: row.assessmentResultId,
    assessmentInstanceId: row.assessmentInstanceId,
    assessmentDate: row.assessmentDate,
    answers: answersByInstance.get(row.assessmentInstanceId) ?? {},
  }
}

/**
 * Load one specific STRESSORS result by result id (scoped to client & practice).
 */
export async function loadStressorsResultById(
  assessmentResultId: string,
  clientId: string,
  practiceId: string
): Promise<LoadedStressorsResult | null> {
  const [row] = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
      assessmentDate: assessmentResults.assessmentDate,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .where(
      and(
        eq(assessmentResults.assessmentResultId, assessmentResultId),
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, STRESSORS_ASSESSMENT_CODE)
      )
    )
    .limit(1)

  if (!row) return null

  const answersByInstance = await loadAnswersByInstanceId(clientId, practiceId, [
    row.assessmentInstanceId,
  ])

  return {
    assessmentResultId: row.assessmentResultId,
    assessmentInstanceId: row.assessmentInstanceId,
    assessmentDate: row.assessmentDate,
    answers: answersByInstance.get(row.assessmentInstanceId) ?? {},
  }
}

/**
 * Load this STRESSORS result and up to five earlier STRESSORS results for the
 * client, newest first (AS-8). Practice-scoped and client-scoped.
 */
export async function loadStressorsHistoryUpToResult(params: {
  clientId: string
  practiceId: string
  assessmentResultId: string
  limit?: number
}): Promise<StressorsResultSnapshot[]> {
  const {
    clientId,
    practiceId,
    assessmentResultId,
    limit = STRESSORS_COMPARISON_MAX_COLUMNS,
  } = params

  const rows = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
      assessmentDate: assessmentResults.assessmentDate,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .where(
      and(
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, STRESSORS_ASSESSMENT_CODE)
      )
    )
    .orderBy(
      desc(assessmentResults.assessmentDate),
      desc(assessmentResults.createdAt)
    )

  const currentIndex = rows.findIndex(
    (row) => row.assessmentResultId === assessmentResultId
  )
  const slice =
    currentIndex >= 0
      ? rows.slice(currentIndex, currentIndex + limit)
      : rows.slice(0, limit)

  if (slice.length === 0) return []

  const answersByInstance = await loadAnswersByInstanceId(
    clientId,
    practiceId,
    slice.map((row) => row.assessmentInstanceId)
  )

  return slice.map((row) => ({
    assessmentResultId: row.assessmentResultId,
    assessmentDate: row.assessmentDate,
    answers: answersByInstance.get(row.assessmentInstanceId) ?? {},
  }))
}
