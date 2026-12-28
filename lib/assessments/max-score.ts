import { and, eq, max, notInArray } from "drizzle-orm"

import { assessmentElements, assessmentOptions } from "@/db/schema"
import { sharedElementsOnly } from "@/lib/assessments/element-scope"
import { PCPTSD5_GATE_KEY } from "@/lib/assessments/pcptsd5"
import { db } from "@/lib/db"

/** Questions with a stored number that the scoring rule leaves out of the total. */
const NOT_SCORED_ELEMENT_KEYS = [PCPTSD5_GATE_KEY]

/** The most the scoring rule can give: each scored question's highest option, added up. */
export async function getMaxScoreForAssessmentDefinition(
  assessmentDefinitionId: string
): Promise<number> {
  const rows = await db
    .select({
      maxScore: max(assessmentOptions.scoreValue),
    })
    .from(assessmentOptions)
    .innerJoin(
      assessmentElements,
      eq(
        assessmentOptions.assessmentElementId,
        assessmentElements.assessmentElementId
      )
    )
    .where(
      and(
        eq(assessmentElements.assessmentDefinitionId, assessmentDefinitionId),
        sharedElementsOnly(),
        notInArray(assessmentElements.elementKey, NOT_SCORED_ELEMENT_KEYS),
        eq(assessmentElements.isActive, true),
        eq(assessmentElements.dataType, "integer")
      )
    )
    .groupBy(assessmentOptions.assessmentElementId)

  return rows.reduce((total, row) => total + Number(row.maxScore ?? 0), 0)
}
