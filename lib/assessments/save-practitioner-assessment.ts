"use server"

import { and, eq } from "drizzle-orm"
import { redirect } from "next/navigation"

import { couldNot, enter, questionsNeedAnswer, TREATMENT_PLAN_CHANGED } from "@/lib/ui/message-words"
import {
  assessmentInstances,
  assessmentResults,
} from "@/db/schema"
import {
  toResponseRows,
  validateAnswers,
  type FormAnswers,
  type FormElement,
  type FormResponseRow,
} from "@/lib/assessments/form-rules"
import {
  loadFormDefinitionByCode,
  type LoadedFormDefinition,
} from "@/lib/assessments/load-form-definition"
import { loadNewForm } from "@/lib/assessments/load-new-form"
import { loadCompletedByForInstance } from "@/lib/assessments/load-stressors"
import {
  persistEditPractitionerAssessmentInTx,
  persistNewPractitionerAssessmentInTx,
} from "@/lib/assessments/persist-practitioner-assessment"
import { versionToWorkOn } from "@/lib/documents/versions"
import { canCompleteInSharedForm } from "@/lib/assessments/practitioner-routes"
import {
  scoreAssessment,
  type ScoreAssessmentResult,
} from "@/lib/assessments/scoring/score-assessment"
import { getPractitionerContext } from "@/lib/auth"
import { SUBMIT_SIGNED_OUT_MESSAGE } from "@/lib/assessments/submit-error-copy"
import { practiceLocalToUtc } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import type { NewNote } from "@/lib/session-notes/new-note"
import { startSessionNote } from "@/lib/session-notes/start-note"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { clientInPractice } from "@/lib/practice/in-practice"

/**
 * Score when scoring_enabled is true, or for mse (scoring_enabled false but
 * the shared save still writes severity + structured_score_json).
 */
function scorePractitionerResponses(
  definition: Pick<
    LoadedFormDefinition,
    "assessmentCode" | "scoringEnabled" | "elementScoreMetaByKey" | "elements"
  >,
  rows: FormResponseRow[]
): ScoreAssessmentResult | null {
  const shouldScore =
    definition.scoringEnabled || definition.assessmentCode === "mse"
  if (!shouldScore) return null

  const elementsByKey = new Map(
    definition.elements.map((el: FormElement) => [el.elementKey, el])
  )

  return scoreAssessment({
    assessmentCode: definition.assessmentCode,
    responses: rows.map((row) => {
      const meta = definition.elementScoreMetaByKey[row.elementKey]
      const element = elementsByKey.get(row.elementKey)
      const option = element?.options.find((o) => o.value === row.responseValue)
      return {
        elementKey: row.elementKey,
        domainCode: meta?.domainCode ?? null,
        dataType: meta?.dataType ?? "",
        scoreValue: row.scoreValue,
        responseValue: row.responseValue,
        optionLabel: option?.label,
        isReportingBaseline: option?.isReportingBaseline,
      }
    }),
  })
}

export type SavePractitionerAssessmentState = {
  error?: string
  fieldErrors?: Array<{ elementKey: string; message: string }>
}

function parseAnswersJson(raw: string): FormAnswers | null {
  try {
    const parsed = JSON.parse(raw) as FormAnswers
    if (!parsed || typeof parsed !== "object") return null
    return parsed
  } catch {
    return null
  }
}

function assessmentDateFromInput(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null
  const [year, month, day] = dateStr.split("-").map(Number)
  return practiceLocalToUtc(new Date(year, month - 1, day, 12, 0, 0, 0))
}

function sharedFormGate(definition: {
  assessmentCode: string
  clientCompletable: boolean
  practitionerCompletable: boolean
  isActive: boolean
  elements: unknown[]
}) {
  return canCompleteInSharedForm({
    assessmentCode: definition.assessmentCode,
    clientCompletable: definition.clientCompletable,
    practitionerCompletable: definition.practitionerCompletable,
    isActive: definition.isActive,
    hasActiveElements: definition.elements.length > 0,
  })
}

export async function saveNewPractitionerAssessment(
  clientId: string,
  assessmentCode: string,
  /** Started from a note that isn't saved yet: this creates it (DP-12). */
  newNote: NewNote | null,
  /** The client's own questions as they were on the form (BTP). */
  askedQuestions: string[] | null,
  _prev: SavePractitionerAssessmentState,
  formData: FormData
): Promise<SavePractitionerAssessmentState> {
  const context = await getPractitionerContext()
  if (!context) {
    return { error: SUBMIT_SIGNED_OUT_MESSAGE }
  }

  if (!(await clientInPractice(clientId, context.practiceId))) {
    return { error: "Client not found." }
  }

  const sessionNoteIdRaw = String(formData.get("session_note_id") ?? "").trim()
  let sessionNoteId = sessionNoteIdRaw || null
  let noteSaved = false
  if (sessionNoteId) {
    const note = await loadSessionNoteForPractice(
      sessionNoteId,
      context.practiceId
    )
    const starts = !note && newNote?.id === sessionNoteId && newNote.clientId === clientId
    if (!starts && note?.clientId !== clientId) {
      return { error: "Session note not found for this client." }
    }
    // The note may have a newer version by the time this is saved.
    if (note) {
      noteSaved = true
      sessionNoteId = await versionToWorkOn(
        "session_note",
        { id: note.sessionNoteId, clientId },
        context.practiceId
      )
    }
  }

  const form = await loadNewForm(assessmentCode, clientId, context.practiceId)
  const definition = form?.definition
  // A rating must never be saved against a goal it wasn't given for.
  if (form?.ownQuestions && JSON.stringify(form.ownQuestions) !== JSON.stringify(askedQuestions)) {
    return { error: TREATMENT_PLAN_CHANGED }
  }
  if (!definition || !sharedFormGate(definition)) {
    return { error: "Assessment definition not found." }
  }

  const answers = parseAnswersJson(String(formData.get("answers_json") ?? ""))
  if (!answers) {
    return { error: "Invalid answers payload." }
  }

  const assessmentDateRaw = String(formData.get("assessment_date") ?? "").trim()
  const assessmentDate = assessmentDateFromInput(assessmentDateRaw)
  if (!assessmentDate) {
    return { error: enter("a valid date of assessment") }
  }

  const fieldErrors = validateAnswers(definition.elements, answers)
  if (fieldErrors.length > 0) {
    return {
      error: questionsNeedAnswer(fieldErrors.length),
      fieldErrors,
    }
  }

  const rows = toResponseRows(definition.elements, answers)
  const now = new Date()

  const scored = scorePractitionerResponses(definition, rows)

  let resultId: string | null = null

  const startsNote = Boolean(newNote) && newNote?.id === sessionNoteId && !noteSaved
  try {
    await db.transaction(async (tx) => {
      if (newNote && startsNote && !(await startSessionNote(tx, context, newNote, null))) {
        throw new UserMessage("Session note not found for this client.")
      }
      const saved = await persistNewPractitionerAssessmentInTx(tx, {
        definition,
        ownQuestions: form.ownQuestions,
        clientId,
        practiceId: context.practiceId,
        practitionerProfileId: context.practitionerProfileId,
        userId: context.userId,
        sessionNoteId,
        assessmentDate,
        rows,
        scored,
        now,
      })
      resultId = saved.assessmentResultId
    })
  } catch (error) {
    if (error instanceof UserMessage) return { error: messageForUser(error, couldNot("save", "the assessment")) }
    throw error
  }

  // The note it was started from is saved now, and still to be written.
  if (startsNote) redirect(`/session-notes/${sessionNoteId}`)
  // NV-4: New → Save shows the new record (result).
  if (!resultId) {
    redirect(`/clients/${clientId}/assessments`)
  }
  redirect(`/clients/${clientId}/results/${resultId}`)
}

export async function saveEditPractitionerAssessment(
  clientId: string,
  instanceId: string,
  _prev: SavePractitionerAssessmentState,
  formData: FormData
): Promise<SavePractitionerAssessmentState> {
  const context = await getPractitionerContext()
  if (!context) {
    return { error: SUBMIT_SIGNED_OUT_MESSAGE }
  }

  if (!(await clientInPractice(clientId, context.practiceId))) {
    return { error: "Client not found." }
  }

  const [instance] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      clientId: assessmentInstances.clientId,
      practiceId: assessmentInstances.practiceId,
    })
    .from(assessmentInstances)
    .where(
      and(
        eq(assessmentInstances.assessmentInstanceId, instanceId),
        eq(assessmentInstances.clientId, clientId),
        eq(assessmentInstances.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!instance) {
    return { error: "Assessment instance not found." }
  }

  // AT-25: client-completed answers must never be edited.
  if ((await loadCompletedByForInstance(instanceId)) === "client") {
    return {
      error: "This assessment was completed by the client and cannot be edited.",
    }
  }

  // Gate on the instance's own definition (not only the posted code).
  const assessmentCode = String(formData.get("assessment_code") ?? "").trim()
  const definition = await loadFormDefinitionByCode(assessmentCode, { assessmentInstanceId: instanceId })
  if (
    !definition ||
    definition.assessmentDefinitionId !== instance.assessmentDefinitionId
  ) {
    return { error: "Assessment definition not found." }
  }
  if (!sharedFormGate(definition)) {
    return { error: "This assessment cannot be edited with the shared form." }
  }

  const answers = parseAnswersJson(String(formData.get("answers_json") ?? ""))
  if (!answers) {
    return { error: "Invalid answers payload." }
  }

  const assessmentDateRaw = String(formData.get("assessment_date") ?? "").trim()
  const assessmentDate = assessmentDateFromInput(assessmentDateRaw)
  if (!assessmentDate) {
    return { error: enter("a valid date of assessment") }
  }

  const fieldErrors = validateAnswers(definition.elements, answers)
  if (fieldErrors.length > 0) {
    return {
      error: questionsNeedAnswer(fieldErrors.length),
      fieldErrors,
    }
  }

  const rows = toResponseRows(definition.elements, answers)
  const now = new Date()

  const scored = scorePractitionerResponses(definition, rows)

  let resultId: string | null = null

  await db.transaction(async (tx) => {
    const saved = await persistEditPractitionerAssessmentInTx(tx, {
      definition,
      instanceId,
      clientId,
      practiceId: context.practiceId,
      userId: context.userId,
      assessmentDate,
      rows,
      scored,
      now,
    })
    resultId = saved.assessmentResultId
  })

  // NV-4: Edit → Save shows the record (result).
  if (!resultId) {
    const [existing] = await db
      .select({
        assessmentResultId: assessmentResults.assessmentResultId,
      })
      .from(assessmentResults)
      .where(eq(assessmentResults.assessmentInstanceId, instanceId))
      .limit(1)
    resultId = existing?.assessmentResultId ?? null
  }
  if (!resultId) {
    redirect(`/clients/${clientId}/assessments`)
  }
  redirect(`/clients/${clientId}/results/${resultId}`)
}
