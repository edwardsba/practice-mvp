/**
 * Assessments with no shared questions: each client's are written for them
 * (AS-10), so a count of shared questions is nought and says nothing.
 */
export function hasOwnQuestions(assessmentCode: string): boolean {
  return assessmentCode === "BTP"
}

/** Shown where a question count or list would be. */
export const OWN_QUESTIONS_TEXT = "Written for each client"
