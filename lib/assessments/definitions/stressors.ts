import type { FormElement, FormOption } from "@/lib/assessments/form-rules"

export const STRESSORS_ASSESSMENT_CODE = "STRESSORS"
export const STRESSORS_ASSESSMENT_NAME = "Stressors"
export const STRESSORS_GROUP_LABEL = "Current stressors"
export const STRESSORS_CLIENT_LAYOUT = "one_page" as const
export const STRESSORS_CLIENT_INTRO =
  'These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose "I\'d rather talk about it in person".'
export const STRESSORS_INTRO_KEY = "st_intro"
export const STRESSORS_INTRO_TEXT =
  "Is any of this causing you stress at the moment?"

const YES_NO_OPTIONS: FormOption[] = [
  { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
  { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
]

/**
 * The 13 active STRESSORS categories (Round ST.3, AS-9).
 * Shared by client and practitioner forms; no notes.
 */
export const STRESSORS_CATEGORIES = [
  { key: "st_caregivers", label: "Primary caregivers and siblings", displayOrder: 10 },
  { key: "st_partners_children", label: "Partners and children", displayOrder: 20 },
  { key: "st_friends", label: "Friends", displayOrder: 30 },
  { key: "st_work", label: "Work", displayOrder: 40 },
  { key: "st_study", label: "Study", displayOrder: 50 },
  { key: "st_money", label: "Money", displayOrder: 60 },
  { key: "st_legal_matters", label: "Legal matters", displayOrder: 70 },
  { key: "st_police", label: "Police", displayOrder: 80 },
  { key: "st_accidents", label: "Accidents", displayOrder: 90 },
  { key: "st_own_health", label: "Your own health", displayOrder: 100 },
  { key: "st_others_health", label: "Health of someone close", displayOrder: 110 },
  { key: "st_loss", label: "Loss of a loved one", displayOrder: 120 },
  { key: "st_other", label: "Something else", displayOrder: 130 },
] as const

export type StressorsCategory = (typeof STRESSORS_CATEGORIES)[number]
export type StressorsCategoryKey = StressorsCategory["key"]

/** Retired in ST.3 (kept inactive in DB so earlier results still show them in their answer table). */
export const STRESSORS_RETIRED_KEYS = [
  "st_work_study",
  "st_legal",
  "st_caregivers_note",
  "st_partners_children_note",
  "st_friends_note",
  "st_work_study_note",
  "st_money_note",
  "st_legal_note",
  "st_own_health_note",
  "st_others_health_note",
  "st_loss_note",
  "st_other_note",
] as const

const INTRO_ELEMENT: FormElement = {
  elementKey: STRESSORS_INTRO_KEY,
  elementType: "note",
  questionText: STRESSORS_INTRO_TEXT,
  groupLabel: STRESSORS_GROUP_LABEL,
  subgroupLabel: null,
  displayOrder: 5,
  isRequired: false,
  parentElementKey: null,
  showWhen: null,
  requiredGroupKey: null,
  helpText: null,
  options: [],
}

/** Active Stressors form elements: intro note (order 5), then 13 Yes / No questions with in-person (orders 10–130). */
export const STRESSORS_ELEMENTS: FormElement[] = [
  INTRO_ELEMENT,
  ...STRESSORS_CATEGORIES.map(
    (category): FormElement => ({
      elementKey: category.key,
      elementType: "yes_no",
      questionText: category.label,
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: category.displayOrder,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      allowInPerson: true,
      options: YES_NO_OPTIONS,
    })
  ),
]

export const STRESSORS_ELEMENT_COUNT = STRESSORS_ELEMENTS.length
