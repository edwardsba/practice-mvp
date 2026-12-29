import "server-only"

import { and, asc, desc, eq, inArray } from "drizzle-orm"

import {
  assessmentAccessLinks,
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
  completedByFromAccessLink,
  STRESSORS_COMPARISON_MAX_COLUMNS,
  type StressorsCompletedBy,
  type StressorsResultSnapshot,
} from "@/lib/assessments/stressors-summary"
import { db } from "@/lib/db"

export { completedByFromAccessLink, type StressorsCompletedBy }

export type LoadedStressorsResult = {
  assessmentResultId: string
  assessmentInstanceId: string
  assessmentDate: Date
  completedBy: StressorsCompletedBy
  answers: FormAnswers
}

/**
 * Single helper: determine completedBy ("client" | "practitioner") for a batch
 * of assessment instances by checking assessment_access_links.submitted_at.
 */
export async function loadCompletedByForInstances(
  instanceIds: string[],
  tx: Pick<typeof db, "select"> = db
): Promise<Map<string, StressorsCompletedBy>> {
  const map = new Map<string, StressorsCompletedBy>()
  if (instanceIds.length === 0) return map

  const links = await tx
    .select({
      assessmentInstanceId: assessmentAccessLinks.assessmentInstanceId,
      submittedAt: assessmentAccessLinks.submittedAt,
    })
    .from(assessmentAccessLinks)
    .where(inArray(assessmentAccessLinks.assessmentInstanceId, instanceIds))

  const linksByInstance = new Map<
    string,
    Array<{ submittedAt: Date | null }>
  >()
  for (const link of links) {
    const list = linksByInstance.get(link.assessmentInstanceId) ?? []
    list.push({ submittedAt: link.submittedAt })
    linksByInstance.set(link.assessmentInstanceId, list)
  }

  for (const instanceId of instanceIds) {
    const instanceLinks = linksByInstance.get(instanceId) ?? []
    const submitted = instanceLinks.find((row) => row.submittedAt != null) ?? null
    map.set(instanceId, completedByFromAccessLink(submitted))
  }

  return map
}

export async function loadCompletedByForInstance(
  assessmentInstanceId: string
): Promise<StressorsCompletedBy> {
  const map = await loadCompletedByForInstances([assessmentInstanceId])
  return map.get(assessmentInstanceId) ?? "practitioner"
}

async function loadAnswersByInstanceId(
  clientId: string,
  practiceId: string,
  instanceIds: string[],
  tx: Pick<typeof db, "select"> = db
): Promise<Map<string, FormAnswers>> {
  const map = new Map<string, FormAnswers>()
  if (instanceIds.length === 0) return map

  const responseRows = await tx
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
 * Load the latest STRESSORS assessment result and its answers for a client,
 * optionally filtered by who completed it ("client" | "practitioner").
 * Practice-scoped and client-scoped.
 */
export async function loadLatestStressorsResult(
  clientId: string,
  practiceId: string,
  options?: { completedBy?: StressorsCompletedBy }
): Promise<LoadedStressorsResult | null> {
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

  if (rows.length === 0) return null

  const completedByMap = await loadCompletedByForInstances(
    rows.map((row) => row.assessmentInstanceId)
  )

  const match = options?.completedBy
    ? rows.find(
        (row) =>
          (completedByMap.get(row.assessmentInstanceId) ?? "practitioner") ===
          options.completedBy
      )
    : rows[0]

  if (!match) return null

  const answersByInstance = await loadAnswersByInstanceId(clientId, practiceId, [
    match.assessmentInstanceId,
  ])

  return {
    assessmentResultId: match.assessmentResultId,
    assessmentInstanceId: match.assessmentInstanceId,
    assessmentDate: match.assessmentDate,
    completedBy: completedByMap.get(match.assessmentInstanceId) ?? "practitioner",
    answers: answersByInstance.get(match.assessmentInstanceId) ?? {},
  }
}

export async function loadLatestPractitionerStressorsResult(
  clientId: string,
  practiceId: string
): Promise<LoadedStressorsResult | null> {
  return loadLatestStressorsResult(clientId, practiceId, {
    completedBy: "practitioner",
  })
}

export async function loadLatestClientStressorsResult(
  clientId: string,
  practiceId: string
): Promise<LoadedStressorsResult | null> {
  return loadLatestStressorsResult(clientId, practiceId, {
    completedBy: "client",
  })
}

/**
 * Load one specific STRESSORS result by result id (scoped to client & practice).
 */
export async function loadStressorsResultById(
  assessmentResultId: string,
  clientId: string,
  practiceId: string,
  tx: Pick<typeof db, "select"> = db
): Promise<LoadedStressorsResult | null> {
  const [row] = await tx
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

  const [answersByInstance, completedByMap] = await Promise.all([
    loadAnswersByInstanceId(clientId, practiceId, [row.assessmentInstanceId], tx),
    loadCompletedByForInstances([row.assessmentInstanceId], tx),
  ])

  return {
    assessmentResultId: row.assessmentResultId,
    assessmentInstanceId: row.assessmentInstanceId,
    assessmentDate: row.assessmentDate,
    completedBy: completedByMap.get(row.assessmentInstanceId) ?? "practitioner",
    answers: answersByInstance.get(row.assessmentInstanceId) ?? {},
  }
}

/**
 * Load this STRESSORS result and up to five earlier STRESSORS results for the
 * client, newest first (AS-8, AS-9). Practice-scoped and client-scoped.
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

  const instanceIds = slice.map((row) => row.assessmentInstanceId)
  const [answersByInstance, completedByMap] = await Promise.all([
    loadAnswersByInstanceId(clientId, practiceId, instanceIds),
    loadCompletedByForInstances(instanceIds),
  ])

  return slice.map((row) => ({
    assessmentResultId: row.assessmentResultId,
    assessmentDate: row.assessmentDate,
    completedBy: completedByMap.get(row.assessmentInstanceId) ?? "practitioner",
    answers: answersByInstance.get(row.assessmentInstanceId) ?? {},
  }))
}
