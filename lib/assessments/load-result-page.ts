import "server-only"

import { and, asc, eq } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
  clients,
  sessionNotes,
} from "@/db/schema"
import {
  buildAnswerSections,
  type AnswerSection,
} from "@/lib/assessments/answer-rows"
import { formalNameOf, nicknameOf, resultInstructionsOf } from "@/lib/assessments/assessment-names"
import type { ResultCompletedBy } from "@/lib/assessments/completed-by-label"
import { answersFromResponseRows } from "@/lib/assessments/form-rules"
import { getFunctionalImpairmentLabelForResult } from "@/lib/assessments/impairment"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import {
  loadCompletedByForInstance,
  loadStressorsHistoryUpToResult,
} from "@/lib/assessments/load-stressors"
import { getMaxScoreForAssessmentDefinition } from "@/lib/assessments/max-score"
import {
  buildPractitionerEditHref,
  canCompleteInSharedForm,
} from "@/lib/assessments/practitioner-routes"
import { canShowResultEdit } from "@/lib/assessments/result-edit"
import {
  resultNeed,
  resultSummaryLines,
  importedCompletedBy,
  storedResultSections,
  type ResultSummaryExtras,
  type ResultSummaryLine,
} from "@/lib/assessments/result-summaries"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import { sageSrResponses } from "@/lib/sage-sr/result-content"
import { scoreSageSrPersonalityCriteria } from "@/lib/sage-sr/score-personality-criteria"

export type ResultPageData = {
  clientName: string
  nickname: string
  formalName: string
  template: string
  assessmentDate: Date | string | null
  completedBy: ResultCompletedBy
  editHref: string | null
  sessionNote: { sessionNoteId: string; sessionDate: string | null } | null
  summary: ResultSummaryLine[]
  /** Null when this type of assessment doesn't show them, or it has none (AT-28). */
  instructions: string | null
  sections: AnswerSection[]
}

/** The one loader behind every assessment result page (AT-23). */
export async function loadResultPage(params: {
  clientId: string
  resultId: string
  practiceId: string
}): Promise<ResultPageData | null> {
  const { clientId, resultId, practiceId } = params

  const [result] = await db
    .select({
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
      score: assessmentResults.score,
      severity: assessmentResults.severity,
      acuteRiskRating: assessmentResults.acuteRiskRating,
      structuredScore: assessmentResults.structuredScoreJson,
      assessmentDate: assessmentResults.assessmentDate,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      template: assessmentDefinitions.template,
      instructions: assessmentDefinitions.instructions,
      assessmentCode: assessmentDefinitions.assessmentCode,
      clientCompletable: assessmentDefinitions.clientCompletable,
      practitionerCompletable: assessmentDefinitions.practitionerCompletable,
      isActive: assessmentDefinitions.isActive,
      scoringEnabled: assessmentDefinitions.scoringEnabled,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      sessionNoteId: sessionNotes.sessionNoteId,
      sessionDate: sessionNotes.sessionDate,
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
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
    .innerJoin(
      clients,
      and(
        eq(clients.clientId, assessmentResults.clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .leftJoin(
      sessionNotes,
      and(
        eq(sessionNotes.sessionNoteId, assessmentInstances.sessionNoteId),
        eq(sessionNotes.practiceId, practiceId),
        eq(sessionNotes.clientId, clientId)
      )
    )
    .where(
      and(
        eq(assessmentResults.assessmentResultId, resultId),
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId)
      )
    )
    .limit(1)

  if (!result) return null

  const instanceId = result.assessmentInstanceId
  const [definition, responseRows, filledInBy, maxScore] = await Promise.all([
    loadFormDefinitionByCode(result.assessmentCode, {
      includeInactiveElements: true,
      assessmentInstanceId: instanceId,
    }),
    db
      .select({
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
          eq(assessmentResponses.assessmentInstanceId, instanceId),
          eq(assessmentResponses.clientId, clientId),
          eq(assessmentResponses.practiceId, practiceId)
        )
      )
      .orderBy(
        asc(assessmentElements.displayOrder),
        asc(assessmentResponses.responseOrder)
      ),
    loadCompletedByForInstance(instanceId),
    result.score != null
      ? getMaxScoreForAssessmentDefinition(result.assessmentDefinitionId)
      : null,
  ])

  const completedBy = importedCompletedBy(result.assessmentCode) ?? filledInBy
  const elements = definition?.elements ?? []
  const answers = answersFromResponseRows(responseRows)

  const extras: ResultSummaryExtras = {
    score: result.score,
    maxScore,
    severity: result.severity,
    acuteRiskRating: result.acuteRiskRating,
    structuredScore: result.structuredScore,
    scoringEnabled: result.scoringEnabled,
    assessmentDate: result.assessmentDate,
    completedBy,
  }
  const need = resultNeed(result.assessmentCode)
  if (need?.kind === "functionalImpairment") {
    extras.functionalImpairment = await getFunctionalImpairmentLabelForResult(
      instanceId,
      need.elementKey
    )
  } else if (need?.kind === "stressorsHistory") {
    extras.stressorsHistory = await loadStressorsHistoryUpToResult({
      clientId,
      practiceId,
      assessmentResultId: resultId,
    })
  } else if (need?.kind === "personalityCriteria") {
    // Only the Response Report has the raw answers. Without it there is
    // nothing to work out, rather than "0 met" for every disorder.
    const responses = sageSrResponses(result.structuredScore)
    if (responses.length > 0) {
      extras.criteriaScores = await scoreSageSrPersonalityCriteria(responses)
    }
  }

  const canEdit = canShowResultEdit({
    template: result.template,
    completedBy,
    canCompleteInSharedForm: canCompleteInSharedForm({
      assessmentCode: result.assessmentCode,
      clientCompletable: result.clientCompletable,
      practitionerCompletable: result.practitionerCompletable,
      isActive: result.isActive,
      hasActiveElements: elements.length > 0,
    }),
  })

  return {
    clientName: clientNameOnScreen(result).trim(),
    nickname: nicknameOf(result),
    formalName: formalNameOf(result),
    template: result.template,
    assessmentDate: result.assessmentDate,
    completedBy,
    editHref: canEdit ? buildPractitionerEditHref({ clientId, instanceId }) : null,
    sessionNote: result.sessionNoteId
      ? { sessionNoteId: result.sessionNoteId, sessionDate: result.sessionDate }
      : null,
    summary: resultSummaryLines(result.assessmentCode, answers, elements, extras),
    instructions: resultInstructionsOf(result),
    sections: [
      ...storedResultSections(result.assessmentCode, result.structuredScore),
      ...(elements.length > 0 ? buildAnswerSections(elements, answers) : []),
    ],
  }
}
