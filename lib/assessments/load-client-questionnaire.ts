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
import type { BatteryNavContext } from "@/lib/assessments/battery-nav"
import { loadBatteryNavContext } from "@/lib/assessments/battery-nav"
import {
  parseClientFormLayout,
  type ClientFormLayout,
} from "@/lib/assessments/client-layout"
import { clientAssessmentRouteForTemplate } from "@/lib/assessments/client-questionnaire-route"
import { parseFormListConfig } from "@/lib/assessments/form-lists"
import type {
  FormAnswers,
  FormElement,
  FormElementType,
  FormOption,
  FormShowWhen,
} from "@/lib/assessments/form-rules"
import { definitionUsesSharedClientForm } from "@/lib/assessments/needs-shared-client-form"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"

export type ClientQuestionnaireConditionalSkip = {
  triggerElementKey: string
  triggerValue: string
  /** elementKey → default value when skipped */
  skippedDefaults: Record<string, string>
}

export type ClientQuestionnaireData = {
  practiceName: string
  title: string
  instructions: string
  assessmentCode: string
  clientLayout: ClientFormLayout
  elements: FormElement[]
  elementIdByKey: Record<string, string>
  /** Prefer /api/assessments/submit-form when true; else legacy radio submit. */
  useSharedSubmit: boolean
  carriedAnswers: FormAnswers
  submittedAnswers: FormAnswers
  contextNote: string | null
  conditionalSkip: ClientQuestionnaireConditionalSkip | null
  batteryNextToken?: string
  batteryNav: BatteryNavContext
}

const ELEMENT_TYPES = new Set<FormElementType>([
  "radio",
  "yes_no",
  "checkbox",
  "tick",
  "text_list",
  "long_text",
  "short_text",
  "date",
  "person_list",
  "history_list",
  "note",
])

function asElementType(value: string): FormElementType {
  if (ELEMENT_TYPES.has(value as FormElementType)) {
    return value as FormElementType
  }
  return "radio"
}

function parseShowWhen(value: unknown): FormShowWhen | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const key = record.key
  if (typeof key !== "string" || !key.trim()) return null
  const values = record.in
  if (!Array.isArray(values) || !values.every((item) => typeof item === "string")) {
    return null
  }
  return { key, in: values as string[] }
}

function isLinkUsable(
  accessStatus: string,
  expiresAt: Date,
  allowSubmitted = false
) {
  if (expiresAt.getTime() <= Date.now()) return false
  if (accessStatus === "active") return true
  return allowSubmitted && accessStatus === "submitted"
}

async function loadElementsForQuestionnaire(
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
        elementType: assessmentElements.elementType,
        displayOrder: assessmentElements.displayOrder,
        isRequired: assessmentElements.isRequired,
        groupLabel: assessmentElements.groupLabel,
        subgroupLabel: assessmentElements.subgroupLabel,
        parentElementKey: assessmentElements.parentElementKey,
        showWhenJson: assessmentElements.showWhenJson,
        requiredGroupKey: assessmentElements.requiredGroupKey,
        helpText: assessmentElements.helpText,
        allowInPerson: assessmentElements.allowInPerson,
        listConfigJson: assessmentElements.listConfigJson,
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
      elementType: assessmentElements.elementType,
      displayOrder: assessmentElements.displayOrder,
      isRequired: assessmentElements.isRequired,
      groupLabel: assessmentElements.groupLabel,
      subgroupLabel: assessmentElements.subgroupLabel,
      parentElementKey: assessmentElements.parentElementKey,
      showWhenJson: assessmentElements.showWhenJson,
      requiredGroupKey: assessmentElements.requiredGroupKey,
      helpText: assessmentElements.helpText,
      allowInPerson: assessmentElements.allowInPerson,
      listConfigJson: assessmentElements.listConfigJson,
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

/**
 * Load a client Questionnaire (AT-14) for /q/[token].
 * Returns ok:false when the link is unusable or the definition is not a questionnaire.
 */
export async function loadClientQuestionnaireForToken(
  rawToken: string,
  options?: { batteryNextToken?: string }
): Promise<{ ok: true; data: ClientQuestionnaireData } | { ok: false }> {
  const tokenHash = hashAssessmentToken(rawToken)
  const batteryNav = await loadBatteryNavContext(
    rawToken,
    options?.batteryNextToken
  )
  const allowSubmitted = batteryNav.isBatteryStep

  const [accessLink] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.tokenHash, tokenHash))
    .limit(1)

  if (
    !accessLink ||
    !isLinkUsable(accessLink.accessStatus, accessLink.expiresAt, allowSubmitted)
  ) {
    return { ok: false }
  }

  if (!accessLink.openedAt) {
    await db.transaction(async (tx) => {
      await tx
        .update(assessmentAccessLinks)
        .set({ openedAt: new Date(), updatedAt: new Date() })
        .where(
          eq(
            assessmentAccessLinks.assessmentAccessLinkId,
            accessLink.assessmentAccessLinkId
          )
        )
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

  if (!instance) return { ok: false }

  const [definition] = await db
    .select({
      assessmentCode: assessmentDefinitions.assessmentCode,
      template: assessmentDefinitions.template,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      clientFacingName: assessmentDefinitions.clientFacingName,
      clientCompletable: assessmentDefinitions.clientCompletable,
      clientLayout: assessmentDefinitions.clientLayout,
      instructions: assessmentDefinitions.instructions,
    })
    .from(assessmentDefinitions)
    .where(
      eq(
        assessmentDefinitions.assessmentDefinitionId,
        instance.assessmentDefinitionId
      )
    )
    .limit(1)

  if (!definition) return { ok: false }
  if (clientAssessmentRouteForTemplate(definition.template) !== "questionnaire") {
    return { ok: false }
  }

  const elementRows = await loadElementsForQuestionnaire(
    definition.assessmentCode,
    instance.assessmentDefinitionId,
    instance.assessmentInstanceId
  )

  const elementIds = elementRows.map((row) => row.assessmentElementId)
  const optionRows =
    elementIds.length === 0
      ? []
      : await db
          .select({
            assessmentElementId: assessmentOptions.assessmentElementId,
            optionLabel: assessmentOptions.optionLabel,
            optionValue: assessmentOptions.optionValue,
            scoreValue: assessmentOptions.scoreValue,
            displayOrder: assessmentOptions.displayOrder,
            isDefaultSelection: assessmentOptions.isDefaultSelection,
            isReportingBaseline: assessmentOptions.isReportingBaseline,
          })
          .from(assessmentOptions)
          .where(inArray(assessmentOptions.assessmentElementId, elementIds))
          .orderBy(asc(assessmentOptions.displayOrder))

  const optionsByElementId = new Map<string, FormOption[]>()
  for (const option of optionRows) {
    const list = optionsByElementId.get(option.assessmentElementId) ?? []
    list.push({
      label: option.optionLabel,
      value: option.optionValue,
      displayOrder: option.displayOrder,
      scoreValue: option.scoreValue,
      isDefaultSelection: option.isDefaultSelection,
      isReportingBaseline: option.isReportingBaseline,
    })
    optionsByElementId.set(option.assessmentElementId, list)
  }

  const elementIdByKey: Record<string, string> = {}
  const elements: FormElement[] = elementRows.map((row) => {
    elementIdByKey[row.elementKey] = row.assessmentElementId
    return {
      elementKey: row.elementKey,
      elementType: asElementType(row.elementType),
      questionText: row.questionText,
      groupLabel: row.groupLabel,
      subgroupLabel: row.subgroupLabel,
      displayOrder: row.displayOrder,
      isRequired: row.isRequired,
      parentElementKey: row.parentElementKey,
      showWhen: parseShowWhen(row.showWhenJson),
      requiredGroupKey: row.requiredGroupKey,
      helpText: row.helpText,
      options: optionsByElementId.get(row.assessmentElementId) ?? [],
      allowInPerson: row.allowInPerson === true,
      listConfig: parseFormListConfig(row.listConfigJson),
    }
  })

  if (elements.length === 0) return { ok: false }

  const useSharedSubmit = definitionUsesSharedClientForm(elements)

  // Legacy radio path still needs every question to have options.
  if (!useSharedSubmit) {
    const radioLike = elements.filter((el) => el.elementType !== "note")
    if (
      radioLike.length === 0 ||
      radioLike.some((el) => el.options.length === 0)
    ) {
      return { ok: false }
    }
  }

  const carriedByKey =
    (instance.carriedResponsesJson as Record<string, string> | null) ?? {}
  const carriedAnswers: FormAnswers = {}
  for (const el of elements) {
    const value = carriedByKey[el.elementKey]
    if (value !== undefined) carriedAnswers[el.elementKey] = [value]
  }
  const contextNote =
    typeof carriedByKey.__context_note === "string"
      ? carriedByKey.__context_note
      : null

  let conditionalSkip: ClientQuestionnaireConditionalSkip | null = null
  if (definition.assessmentCode === "PC_PTSD5") {
    const gate = elements.find((el) => el.elementKey === "pcptsd5_gate")
    const symptoms = elements.filter((el) => el.elementKey.startsWith("pcptsd5_q"))
    if (gate && symptoms.length > 0) {
      conditionalSkip = {
        triggerElementKey: gate.elementKey,
        triggerValue: "0",
        skippedDefaults: Object.fromEntries(
          symptoms.map((el) => [el.elementKey, "0"])
        ),
      }
    }
  }

  const submittedAnswers: FormAnswers = {}
  if (accessLink.accessStatus === "submitted" && allowSubmitted) {
    const existingRows = await db
      .select({
        assessmentElementId: assessmentResponses.assessmentElementId,
        responseValue: assessmentResponses.responseValue,
      })
      .from(assessmentResponses)
      .where(
        eq(
          assessmentResponses.assessmentInstanceId,
          instance.assessmentInstanceId
        )
      )
    const keyById = new Map(
      Object.entries(elementIdByKey).map(([key, id]) => [id, key])
    )
    for (const row of existingRows) {
      const key = keyById.get(row.assessmentElementId)
      if (!key) continue
      const existing = submittedAnswers[key] ?? []
      existing.push(row.responseValue)
      submittedAnswers[key] = existing
    }
  }

  const [practice] = await db
    .select({ practiceName: practices.practiceName })
    .from(practices)
    .where(eq(practices.practiceId, accessLink.practiceId))
    .limit(1)

  if (!practice) return { ok: false }

  return {
    ok: true,
    data: {
      practiceName: practice.practiceName,
      title: clientFacingNameOf(definition),
      instructions: definition.instructions?.trim() ?? "",
      assessmentCode: definition.assessmentCode,
      clientLayout: parseClientFormLayout(definition.clientLayout),
      elements,
      elementIdByKey,
      useSharedSubmit,
      carriedAnswers,
      submittedAnswers,
      contextNote,
      conditionalSkip,
      batteryNextToken: options?.batteryNextToken,
      batteryNav,
    },
  }
}
