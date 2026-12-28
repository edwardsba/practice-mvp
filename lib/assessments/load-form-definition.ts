import { and, asc, eq, inArray } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentOptions,
} from "@/db/schema"
import { nicknameOf } from "@/lib/assessments/assessment-names"
import { sharedAndInstanceElements } from "@/lib/assessments/element-scope"
import { parseFormListConfig } from "@/lib/assessments/form-lists"
import {
  parseClientFormLayout,
  type ClientFormLayout,
} from "@/lib/assessments/client-layout"
import type {
  FormElement,
  FormElementType,
  FormOption,
  FormShowWhen,
} from "@/lib/assessments/form-rules"
import { db } from "@/lib/db"

export type ElementScoreMeta = {
  domainCode: string | null
  dataType: string
}

export type LoadedFormDefinition = {
  assessmentDefinitionId: string
  assessmentCode: string
  nickname: string
  formalName: string
  clientFacingName: string | null
  /** AT-1 template. */
  template: string
  /** Practitioner form / results heading: nickname (AT-2). */
  displayName: string
  scoringEnabled: boolean
  clientCompletable: boolean
  practitionerCompletable: boolean
  clientLayout: ClientFormLayout
  /** AT-5 instructions from the definition; null when none. */
  instructions: string | null
  isActive: boolean
  elements: FormElement[]
  elementIdByKey: Record<string, string>
  /** Scoring metadata keyed by elementKey (domain + data type). */
  elementScoreMetaByKey: Record<string, ElementScoreMeta>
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
  "month_year",
  "person_list",
  "history_list",
  "note",
])

function parseShowWhen(value: unknown): FormShowWhen | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const key = record.key
  if (typeof key !== "string" || !key.trim()) return null

  const listRaw = record.list
  if (listRaw && typeof listRaw === "object" && !Array.isArray(listRaw)) {
    const listRecord = listRaw as Record<string, unknown>
    const list: NonNullable<FormShowWhen["list"]> = {}
    if (
      listRecord.any &&
      typeof listRecord.any === "object" &&
      !Array.isArray(listRecord.any)
    ) {
      list.any = listRecord.any as Record<string, unknown>
    }
    if (
      listRecord.none &&
      typeof listRecord.none === "object" &&
      !Array.isArray(listRecord.none)
    ) {
      list.none = listRecord.none as Record<string, unknown>
    }
    if (list.any || list.none) return { key, list }
  }

  const values = record.in
  if (!Array.isArray(values)) return null
  if (!values.every((item) => typeof item === "string")) return null
  return { key, in: values as string[] }
}

function asElementType(value: string): FormElementType {
  if (ELEMENT_TYPES.has(value as FormElementType)) {
    return value as FormElementType
  }
  return "radio"
}

/**
 * Load an active assessment definition by code with active elements and options,
 * mapped into Round AB FormElement[].
 *
 * Returns the shared questions. Questions written for one assessment (each
 * client's own behavioural targets) come only when that assessment is named.
 */
export async function loadFormDefinitionByCode(
  assessmentCode: string,
  options?: {
    includeInactiveElements?: boolean
    /** Adds the questions written for this one assessment. */
    assessmentInstanceId?: string
  }
): Promise<LoadedFormDefinition | null> {
  const [definition] = await db
    .select({
      assessmentDefinitionId: assessmentDefinitions.assessmentDefinitionId,
      assessmentCode: assessmentDefinitions.assessmentCode,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      clientFacingName: assessmentDefinitions.clientFacingName,
      template: assessmentDefinitions.template,
      scoringEnabled: assessmentDefinitions.scoringEnabled,
      clientCompletable: assessmentDefinitions.clientCompletable,
      practitionerCompletable: assessmentDefinitions.practitionerCompletable,
      clientLayout: assessmentDefinitions.clientLayout,
      instructions: assessmentDefinitions.instructions,
      isActive: assessmentDefinitions.isActive,
    })
    .from(assessmentDefinitions)
    .where(
      and(
        eq(assessmentDefinitions.assessmentCode, assessmentCode),
        eq(assessmentDefinitions.isActive, true)
      )
    )
    .limit(1)

  if (!definition) return null

  const elementRows = await db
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
      domainCode: assessmentElements.domainCode,
      dataType: assessmentElements.dataType,
      isActive: assessmentElements.isActive,
    })
    .from(assessmentElements)
    .where(
      and(
        eq(
          assessmentElements.assessmentDefinitionId,
          definition.assessmentDefinitionId
        ),
        sharedAndInstanceElements(options?.assessmentInstanceId),
        options?.includeInactiveElements
          ? undefined
          : eq(assessmentElements.isActive, true)
      )
    )
    .orderBy(asc(assessmentElements.displayOrder))

  const optionRows =
    elementRows.length === 0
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
          .where(
            inArray(
              assessmentOptions.assessmentElementId,
              elementRows.map((row) => row.assessmentElementId)
            )
          )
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
  const elementScoreMetaByKey: Record<string, ElementScoreMeta> = {}
  const elements: FormElement[] = elementRows.map((row) => {
    elementIdByKey[row.elementKey] = row.assessmentElementId
    elementScoreMetaByKey[row.elementKey] = {
      domainCode: row.domainCode,
      dataType: row.dataType,
    }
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
      isActive: row.isActive !== false,
    }
  })

  return {
    assessmentDefinitionId: definition.assessmentDefinitionId,
    assessmentCode: definition.assessmentCode,
    nickname: definition.nickname,
    formalName: definition.formalName,
    clientFacingName: definition.clientFacingName,
    template: definition.template,
    displayName: nicknameOf(definition),
    scoringEnabled: definition.scoringEnabled,
    clientCompletable: definition.clientCompletable,
    practitionerCompletable: definition.practitionerCompletable,
    clientLayout: parseClientFormLayout(definition.clientLayout),
    instructions: definition.instructions?.trim()
      ? definition.instructions.trim()
      : null,
    isActive: definition.isActive,
    elements,
    elementIdByKey,
    elementScoreMetaByKey,
  }
}
