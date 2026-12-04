import type { FormElement, FormOption } from "@/lib/assessments/form-rules"

export const STRESSORS_ASSESSMENT_CODE = "STRESSORS"
export const STRESSORS_ASSESSMENT_NAME = "Stressors"
export const STRESSORS_GROUP_LABEL = "Current stressors"
export const STRESSORS_HELP_TEXT = "A source of stress at the moment?"

const YES_NO_OPTIONS: FormOption[] = [
  { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
  { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
]

export const STRESSORS_CATEGORIES = [
  {
    key: "st_caregivers",
    noteKey: "st_caregivers_note",
    label: "Primary caregivers and siblings",
    reportNoun: "primary caregivers and siblings",
  },
  {
    key: "st_partners_children",
    noteKey: "st_partners_children_note",
    label: "Partners and children",
    reportNoun: "partners and children",
  },
  {
    key: "st_friends",
    noteKey: "st_friends_note",
    label: "Friends",
    reportNoun: "friends",
  },
  {
    key: "st_work_study",
    noteKey: "st_work_study_note",
    label: "Work and study",
    reportNoun: "work and study",
  },
  {
    key: "st_money",
    noteKey: "st_money_note",
    label: "Money",
    reportNoun: "money",
  },
  {
    key: "st_legal",
    noteKey: "st_legal_note",
    label: "Legal matters, police or accidents",
    reportNoun: "legal matters, police or accidents",
  },
  {
    key: "st_own_health",
    noteKey: "st_own_health_note",
    label: "Your own health",
    reportNoun: "their own health",
  },
  {
    key: "st_others_health",
    noteKey: "st_others_health_note",
    label: "Health of someone close",
    reportNoun: "the health of someone close",
  },
  {
    key: "st_loss",
    noteKey: "st_loss_note",
    label: "Loss of a loved one",
    reportNoun: "the loss of a loved one",
  },
  {
    key: "st_other",
    noteKey: "st_other_note",
    label: "Something else",
    reportNoun: "other stressors",
  },
] as const

export type StressorsCategory = (typeof STRESSORS_CATEGORIES)[number]
export type StressorsCategoryKey = StressorsCategory["key"]

const DRAFTS: Array<Omit<FormElement, "displayOrder">> =
  STRESSORS_CATEGORIES.flatMap((category) => [
    {
      elementKey: category.key,
      elementType: "yes_no" as const,
      questionText: category.label,
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: STRESSORS_HELP_TEXT,
      options: YES_NO_OPTIONS,
    },
    {
      elementKey: category.noteKey,
      elementType: "short_text" as const,
      questionText: "Note (optional)",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      isRequired: false,
      parentElementKey: category.key,
      showWhen: { key: category.key, in: ["yes"] },
      requiredGroupKey: null,
      helpText: null,
      options: [],
    },
  ])

/** Stressors form elements with display_order 10, 20, 30, … */
export const STRESSORS_ELEMENTS: FormElement[] = DRAFTS.map((draft, index) => ({
  ...draft,
  displayOrder: (index + 1) * 10,
}))

export const STRESSORS_ELEMENT_COUNT = STRESSORS_ELEMENTS.length
