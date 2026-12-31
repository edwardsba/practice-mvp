import "server-only"

import { btpFormElements } from "@/lib/assessments/btp"
import { loadFormDefinitionByCode, type LoadedFormDefinition } from "@/lib/assessments/load-form-definition"
import { hasOwnQuestions } from "@/lib/assessments/own-questions"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"

export type NewForm = {
  definition: LoadedFormDefinition
  /** This client's own questions, in order. They are stored when it is submitted, never before. */
  ownQuestions: string[] | null
}

/**
 * An assessment about to be completed for a client. Its questions are the shared ones, or
 * this client's own from their treatment plan, the same ones Send to client uses (AS-10).
 */
export async function loadNewForm(assessmentCode: string, clientId: string, practiceId: string): Promise<NewForm | null> {
  const definition = await loadFormDefinitionByCode(assessmentCode)
  if (!definition) return null
  if (!hasOwnQuestions(definition.assessmentCode)) return { definition, ownQuestions: null }
  const ownQuestions = await loadOwnQuestions(clientId, practiceId)
  return {
    definition: { ...definition, elements: btpFormElements(ownQuestions), elementIdByKey: {}, elementScoreMetaByKey: {} },
    ownQuestions,
  }
}

export async function loadOwnQuestions(clientId: string, practiceId: string): Promise<string[]> {
  return (await loadActiveTreatmentPlanSummary(clientId, practiceId))?.smartGoalItems ?? []
}
