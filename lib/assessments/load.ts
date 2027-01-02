import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
} from "@/db/schema"
import { nicknameOf } from "@/lib/assessments/assessment-names"
import { db } from "@/lib/db"

export async function loadLatestAssessmentResultForClient(
  clientId: string,
  practiceId: string,
  assessmentCode: string
) {
  const [row] = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      score: assessmentResults.score,
      severity: assessmentResults.severity,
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
        eq(assessmentDefinitions.assessmentCode, assessmentCode)
      )
    )
    .orderBy(desc(assessmentResults.assessmentDate))
    .limit(1)

  return row ?? null
}

/** What progress is measured by first, in this order. */
const PROGRESS_CODES = ["PHQ9", "GAD7", "ASSIST"]

export type FirstAndLatestScore = {
  name: string
  /** Null when it has only been done once. */
  first: number | null
  latest: number
}

/** The first score and the latest for each of the three, leaving out any never done. */
export async function loadFirstAndLatestScores(clientId: string, practiceId: string): Promise<FirstAndLatestScore[]> {
  const rows = await db
    .select({
      code: assessmentDefinitions.assessmentCode,
      nickname: assessmentDefinitions.nickname,
      score: assessmentResults.score,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentInstances.assessmentDefinitionId, assessmentDefinitions.assessmentDefinitionId)
    )
    .where(
      and(
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        inArray(assessmentDefinitions.assessmentCode, PROGRESS_CODES),
        isNotNull(assessmentResults.score)
      )
    )
    .orderBy(asc(assessmentResults.assessmentDate), asc(assessmentResults.createdAt))

  return PROGRESS_CODES.flatMap((code) => {
    const mine = rows.filter((row) => row.code === code)
    const last = mine.at(-1)
    if (!last) return []
    return [{ name: nicknameOf(last), first: mine.length > 1 ? mine[0]!.score : null, latest: last.score! }]
  })
}
