import { inArray } from "drizzle-orm"

import { assessmentInstances, assessmentResponses } from "@/db/schema"
import { btpRatingLabel, parseBtpInstanceElementsJson } from "@/lib/assessments/btp"
import { db } from "@/lib/db"

export type BtpTarget = { target: string; score: number; ratingLabel: string }

/** Each BTP's targets and their ratings, in the treatment plan's order, by assessment instance. */
export async function loadBtpTargets(instanceIds: readonly string[]): Promise<Map<string, BtpTarget[]>> {
  if (instanceIds.length === 0) return new Map()
  const ids = [...instanceIds]
  const [instances, responses] = await Promise.all([
    db
      .select({ id: assessmentInstances.assessmentInstanceId, elements: assessmentInstances.instanceElementsJson })
      .from(assessmentInstances)
      .where(inArray(assessmentInstances.assessmentInstanceId, ids)),
    db
      .select({
        id: assessmentResponses.assessmentInstanceId,
        elementId: assessmentResponses.assessmentElementId,
        score: assessmentResponses.scoreValue,
      })
      .from(assessmentResponses)
      .where(inArray(assessmentResponses.assessmentInstanceId, ids)),
  ])
  const scoreOf = new Map(responses.map((row) => [`${row.id} ${row.elementId}`, row.score]))
  return new Map(
    instances.map((instance) => [
      instance.id,
      (parseBtpInstanceElementsJson(instance.elements)?.items ?? [])
        .sort((a, b) => a.index - b.index)
        .map((item) => {
          const score = scoreOf.get(`${instance.id} ${item.elementId}`) ?? 0
          return { target: item.targetText, score, ratingLabel: btpRatingLabel(score) }
        }),
    ])
  )
}
