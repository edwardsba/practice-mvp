import { eq, isNull, or, type SQL } from "drizzle-orm"

import { assessmentElements } from "@/db/schema"

/**
 * Whose questions a query may read (AS-10).
 *
 * Most questions are shared by everyone who completes an assessment. A few
 * belong to one assessment only: each client writes their own behavioural
 * targets, and those rows carry that assessment's instance id. Any query that
 * finds questions by their definition must say which it wants, or it returns
 * every client's own questions.
 */

/** Only the questions everyone gets. */
export function sharedElementsOnly(): SQL {
  return isNull(assessmentElements.assessmentInstanceId)
}

/**
 * The shared questions, plus the ones written for this one assessment.
 * The caller has already checked that the assessment belongs to the practice.
 */
export function sharedAndInstanceElements(
  assessmentInstanceId: string | null | undefined
): SQL {
  if (!assessmentInstanceId) return sharedElementsOnly()
  return or(
    isNull(assessmentElements.assessmentInstanceId),
    eq(assessmentElements.assessmentInstanceId, assessmentInstanceId)
  )!
}
