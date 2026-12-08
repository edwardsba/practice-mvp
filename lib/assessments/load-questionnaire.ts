/**
 * Legacy radio-only client questionnaire loader.
 *
 * Known gap (design guide AS-1 / CP-2): scored client questionnaires (PHQ-9,
 * GAD-7, batteries, …) still use this renderer and `/api/assessments/submit`.
 * They should move to the shared form engine (`AssessmentFormCore` +
 * `/api/assessments/submit-form`) in a later round. Mixed-element instruments
 * such as BACKGROUND_SR already use the shared path via load-client-form.ts.
 */

import { and, asc, eq, inArray } from "drizzle-orm"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentOptions,
  assessmentResponses,
  auditEvents,
  practices,
} from "@/db/schema"
import { clientFacingNameOf } from "@/lib/assessments/assessment-names"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"

export type QuestionnaireOption = {
  value: string
  label: string
}

export type QuestionnaireQuestion = {
  elementId: string
  questionText: string
  isRequired: boolean
  options: QuestionnaireOption[]
}

export type QuestionnaireData = {
  practiceName: string
  /** Client-facing name (AT-2). */
  assessmentName: string
  /** AT-5 instructions from the definition; empty when none. */
  instructionText: string
  questions: QuestionnaireQuestion[]
  // Pre-filled defaults carried forward from an earlier instrument (e.g. the Specific Disorder
  // Selector), keyed by elementId. The corresponding question still renders normally and stays
  // fully editable — this only seeds the form's initial value, it's a default, not a lock.
  carriedResponses: Record<string, string>
  // Previously submitted answers for this instance (when returning to an earlier battery step
  // via Previous), loaded from the server rather than browser storage (PV-4).
  submittedResponses: Record<string, string>
  // Display-only context carried forward from an earlier instrument — e.g. Specific Phobia
  // showing which cluster the Specific Disorder Selector identified. Never a form field, never
  // written to assessment_responses; rendered as a banner above the questions if present.
  contextNote: string | null
  // Small, explicit, scoped mechanism — NOT general-purpose conditional-question
  // infrastructure. Currently only populated for PC_PTSD5: if the gate question is answered
  // "No", the 5 symptom items are hidden and auto-defaulted to "No" so the submission still
  // satisfies the backend's completeness check without the client ever seeing them.
  conditionalSkip: {
    triggerElementId: string
    triggerValue: string
    skippedDefaults: Record<string, string>
  } | null
}

function isLinkUsable(
  accessStatus: string,
  expiresAt: Date,
  allowSubmitted = false
) {
  if (expiresAt.getTime() <= Date.now()) {
    return false
  }

  if (accessStatus === "active") {
    return true
  }

  return allowSubmitted && accessStatus === "submitted"
}

async function loadElementsForInstance(
  assessmentCode: string,
  assessmentDefinitionId: string,
  assessmentInstanceId: string
) {
  if (assessmentCode === "BTP") {
    return db
      .select({
        assessmentElementId: assessmentElements.assessmentElementId,
        elementKey: assessmentElements.elementKey,
        questionText: assessmentElements.questionText,
        isRequired: assessmentElements.isRequired,
        displayOrder: assessmentElements.displayOrder,
      })
      .from(assessmentElements)
      .where(
        and(
          eq(assessmentElements.assessmentInstanceId, assessmentInstanceId),
          eq(assessmentElements.isActive, true)
        )
      )
      .orderBy(asc(assessmentElements.displayOrder))
  }

  return db
    .select({
      assessmentElementId: assessmentElements.assessmentElementId,
      elementKey: assessmentElements.elementKey,
      questionText: assessmentElements.questionText,
      isRequired: assessmentElements.isRequired,
      displayOrder: assessmentElements.displayOrder,
    })
    .from(assessmentElements)
    .where(
      and(
        eq(assessmentElements.assessmentDefinitionId, assessmentDefinitionId),
        eq(assessmentElements.isActive, true)
      )
    )
    .orderBy(asc(assessmentElements.displayOrder))
}

export async function loadQuestionnaireForToken(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
): Promise<{ ok: true; data: QuestionnaireData } | { ok: false }> {
  const tokenHash = hashAssessmentToken(rawToken)

  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.tokenHash, tokenHash))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(
      accessLink.accessStatus,
      accessLink.expiresAt,
      loadOptions?.allowSubmitted
    )
  ) {
    return { ok: false }
  }

  if (!accessLink.openedAt) {
    await db.transaction(async (tx) => {
      await tx
        .update(assessmentAccessLinks)
        .set({
          openedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLink.assessmentAccessLinkId))

      await tx.insert(auditEvents).values({
        practiceId: accessLink.practiceId,
        clientId: accessLink.clientId,
        eventType: "assessment_link.opened",
        entityType: "assessment_access_link",
        entityId: accessLink.assessmentAccessLinkId,
      })
    })
  }

  const [instance] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      carriedResponsesJson: assessmentInstances.carriedResponsesJson,
    })
    .from(assessmentInstances)
    .where(
      eq(assessmentInstances.assessmentInstanceId, accessLink.assessmentInstanceId)
    )
    .limit(1)

  if (!instance) {
    return { ok: false }
  }

  const [definition] = await db
    .select({
      assessmentCode: assessmentDefinitions.assessmentCode,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      clientFacingName: assessmentDefinitions.clientFacingName,
      clientCompletable: assessmentDefinitions.clientCompletable,
      instructions: assessmentDefinitions.instructions,
    })
    .from(assessmentDefinitions)
    .where(
      eq(assessmentDefinitions.assessmentDefinitionId, instance.assessmentDefinitionId)
    )
    .limit(1)

  if (!definition) {
    return { ok: false }
  }

  const elements = await loadElementsForInstance(
    definition.assessmentCode,
    instance.assessmentDefinitionId,
    instance.assessmentInstanceId
  )

  const elementIds = elements.map((element) => element.assessmentElementId)

  const options =
    elementIds.length > 0
      ? await db
          .select({
            assessmentElementId: assessmentOptions.assessmentElementId,
            optionLabel: assessmentOptions.optionLabel,
            optionValue: assessmentOptions.optionValue,
            displayOrder: assessmentOptions.displayOrder,
          })
          .from(assessmentOptions)
          .where(inArray(assessmentOptions.assessmentElementId, elementIds))
          .orderBy(asc(assessmentOptions.displayOrder))
      : []

  const optionsByElement = new Map<string, QuestionnaireOption[]>()
  for (const option of options) {
    const list = optionsByElement.get(option.assessmentElementId) ?? []
    list.push({ value: option.optionValue, label: option.optionLabel })
    optionsByElement.set(option.assessmentElementId, list)
  }

  const questions: QuestionnaireQuestion[] = elements.map((element) => ({
    elementId: element.assessmentElementId,
    questionText: element.questionText,
    isRequired: element.isRequired,
    options: optionsByElement.get(element.assessmentElementId) ?? [],
  }))

  if (questions.length === 0 || questions.some((q) => q.options.length === 0)) {
    return { ok: false }
  }

  // carriedResponsesJson is keyed by elementKey (stable, human-readable) since it's written at
  // trigger time before this instance's own elements are queried. Resolve to elementId here so
  // the frontend can match it against QuestionnaireQuestion.elementId directly.
  const carriedResponsesByKey =
    (instance.carriedResponsesJson as Record<string, string> | null) ?? {}
  const carriedResponses: Record<string, string> = {}
  for (const element of elements) {
    const carriedValue = carriedResponsesByKey[element.elementKey]
    if (carriedValue !== undefined) {
      carriedResponses[element.assessmentElementId] = carriedValue
    }
  }
  // "__context_note" is a reserved key, never a real elementKey — it never matches the loop
  // above, so it's read out separately here rather than risking collision with a real question.
  const contextNote =
    typeof carriedResponsesByKey.__context_note === "string"
      ? carriedResponsesByKey.__context_note
      : null

  let conditionalSkip: QuestionnaireData["conditionalSkip"] = null
  if (definition.assessmentCode === "PC_PTSD5") {
    const gateElement = elements.find((element) => element.elementKey === "pcptsd5_gate")
    const symptomElements = elements.filter((element) =>
      element.elementKey.startsWith("pcptsd5_q")
    )
    if (gateElement && symptomElements.length > 0) {
      conditionalSkip = {
        triggerElementId: gateElement.assessmentElementId,
        triggerValue: "0", // "No"
        skippedDefaults: Object.fromEntries(
          symptomElements.map((element) => [element.assessmentElementId, "0"])
        ),
      }
    }
  }

  const [practice] = await db
    .select({ practiceName: practices.practiceName })
    .from(practices)
    .where(eq(practices.practiceId, accessLink.practiceId))
    .limit(1)

  if (!practice) {
    return { ok: false }
  }

  const submittedResponses: Record<string, string> = {}
  if (accessLink.accessStatus === "submitted" && loadOptions?.allowSubmitted) {
    const existingRows = await db
      .select({
        assessmentElementId: assessmentResponses.assessmentElementId,
        responseValue: assessmentResponses.responseValue,
      })
      .from(assessmentResponses)
      .where(eq(assessmentResponses.assessmentInstanceId, instance.assessmentInstanceId))

    for (const row of existingRows) {
      submittedResponses[row.assessmentElementId] = row.responseValue
    }
  }

  return {
    ok: true,
    data: {
      practiceName: practice.practiceName,
      assessmentName: clientFacingNameOf(definition),
      instructionText: definition.instructions?.trim() ?? "",
      questions,
      carriedResponses,
      submittedResponses,
      contextNote,
      conditionalSkip,
    },
  }
}

async function findUsableAccessLink(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
) {
  const tokenHash = hashAssessmentToken(rawToken)

  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.tokenHash, tokenHash))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(
      accessLink.accessStatus,
      accessLink.expiresAt,
      loadOptions?.allowSubmitted
    )
  ) {
    return null
  }

  return accessLink
}

export async function loadAssessmentCodeForToken(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
): Promise<{ ok: true; assessmentCode: string } | { ok: false }> {
  const accessLink = await findUsableAccessLink(rawToken, loadOptions)
  if (!accessLink) return { ok: false }

  const [instance] = await db
    .select({
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
    })
    .from(assessmentInstances)
    .where(eq(assessmentInstances.assessmentInstanceId, accessLink.assessmentInstanceId))
    .limit(1)

  if (!instance) return { ok: false }

  const [definition] = await db
    .select({ assessmentCode: assessmentDefinitions.assessmentCode })
    .from(assessmentDefinitions)
    .where(
      eq(assessmentDefinitions.assessmentDefinitionId, instance.assessmentDefinitionId)
    )
    .limit(1)

  if (!definition) return { ok: false }

  return { ok: true, assessmentCode: definition.assessmentCode }
}

export async function recordQuestionnaireOpened(
  rawToken: string,
  loadOptions?: { allowSubmitted?: boolean }
): Promise<boolean> {
  const accessLink = await findUsableAccessLink(rawToken, loadOptions)
  if (!accessLink) return false
  if (accessLink.openedAt) return true

  await db.transaction(async (tx) => {
    await tx
      .update(assessmentAccessLinks)
      .set({
        openedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLink.assessmentAccessLinkId))

    await tx.insert(auditEvents).values({
      practiceId: accessLink.practiceId,
      clientId: accessLink.clientId,
      eventType: "assessment_link.opened",
      entityType: "assessment_access_link",
      entityId: accessLink.assessmentAccessLinkId,
    })
  })

  return true
}
