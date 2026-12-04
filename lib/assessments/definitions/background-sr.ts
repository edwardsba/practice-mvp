/**
 * BACKGROUND_SR v6 — shared-form definition (Round ST.3, updating BR.6 v5).
 * One-page layout (CP-2, CP-9, CP-10); 8 titled cards; no sex, gender,
 * pronouns, people cards, caregivers, self-harm, trauma or history text lists (PV-1, CP-7, CP-8).
 * Every Yes / No question in cards 1–6 includes "I'd rather talk about it in person" (CP-3).
 * Source of truth for elements; v6 migration is db/migrations/0102_stressors_shared.sql.
 */

import type { FormElement, FormOption } from "@/lib/assessments/form-rules"
import type { FormListConfig } from "@/lib/assessments/form-lists"
import {
  CLIENT_RELATIONSHIP_STATUSES,
  CLIENT_RELATIONSHIP_STATUS_LABELS,
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYED_WORK_STATUSES,
  HOUSING_STABILITY_OPTIONS,
  HOUSING_TYPE_OPTIONS,
  NECESSITY_KEYS,
  WORK_STATUSES,
  WORK_STATUS_LABELS,
} from "@/lib/client-background/types"

export const BACKGROUND_SR_ASSESSMENT_CODE = "BACKGROUND_SR"
export const BACKGROUND_SR_ASSESSMENT_NAME =
  "Background questionnaire (client self-report)"
export const BACKGROUND_SR_CLIENT_DISPLAY_NAME = "Background questionnaire"
export const BACKGROUND_SR_CLIENT_LAYOUT = "one_page" as const
export const BACKGROUND_SR_CLIENT_INTRO =
  'Please tell us a bit about yourself. Nothing is required — you can skip any question, and for anything sensitive you can choose "I\'d rather talk about it in person".'

/** Element keys removed when moving from v4 to v5. */
export const BACKGROUND_SR_V5_REMOVED_KEYS = [
  "sex",
  "gender_differs",
  "gender_identity",
  "pronouns",
  "cultural_background",
  "language",
  "partner",
  "bsr_has_past_relationships",
  "previous_relationships",
  "children",
  "bsr_raised_by",
  "bsr_raised_by_note",
  "parents",
  "parents_together",
  "bsr_has_siblings",
  "siblings",
] as const

/** Element keys newly added in v5 (all bsr_-prefixed per AS-6). */
export const BACKGROUND_SR_V5_ADDED_KEYS = [
  "bsr_born_in_australia",
  "bsr_country_of_birth",
  "bsr_age_on_arrival",
  "bsr_atsi",
  "bsr_cultural_background_yn",
  "bsr_cultural_background",
  "bsr_language_other",
  "bsr_language",
  "bsr_religion_yn",
  "bsr_disability_detail",
  "bsr_access_needs_yn",
  "bsr_married_before",
  "bsr_other_past_relationships",
] as const

/** Element keys retired (is_active = false) when moving from v5 to v6 (Round ST.3). */
export const BACKGROUND_SR_V6_RETIRED_KEYS = [
  "hist_selfharm",
  "hist_trauma",
  "hist_physical_list",
  "hist_mental_list",
] as const

function opts(pairs: Array<{ label: string; value: string }>): FormOption[] {
  return pairs.map((pair, index) => ({
    label: pair.label,
    value: pair.value,
    displayOrder: index + 1,
    scoreValue: 0,
  }))
}

const YES_NO: FormOption[] = [
  { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
  { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
]

const YES_NO_NOT_SURE: FormOption[] = [
  { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
  { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
  { label: "Not sure", value: "not_sure", displayOrder: 3, scoreValue: 0 },
]

function show(key: string, ...values: string[]) {
  return { key, in: values }
}

const EDUCATION_WITH_FIELD = [
  "Trade apprenticeship",
  "Certificate / diploma",
  "Bachelor degree",
  "Postgraduate",
] as const

const NECESSITY_OPTION_LABELS: Record<(typeof NECESSITY_KEYS)[number], string> = {
  food: "Food",
  prescriptions: "Prescriptions",
  transport: "Transport",
  leisure: "Leisure",
  phoneInternet: "Phone or internet",
}

type ElementDraft = Omit<FormElement, "displayOrder" | "options"> & {
  options?: FormOption[]
  listConfig?: FormListConfig | null
  allowInPerson?: boolean
}

const DRAFTS: ElementDraft[] = [
  // --- 1. Ethnicity and religion ---
  {
    elementKey: "bsr_born_in_australia",
    elementType: "yes_no",
    questionText: "Were you born in Australia?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_country_of_birth",
    elementType: "short_text",
    questionText: "Which country were you born in?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_born_in_australia",
    showWhen: show("bsr_born_in_australia", "no"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "bsr_age_on_arrival",
    elementType: "short_text",
    questionText: "How old were you when you came to Australia?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_born_in_australia",
    showWhen: show("bsr_born_in_australia", "no"),
    requiredGroupKey: null,
    helpText: null,
    listConfig: { wholeNumber: true },
  },
  {
    elementKey: "bsr_atsi",
    elementType: "yes_no",
    questionText: "Are you of Aboriginal or Torres Strait Islander origin?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_cultural_background_yn",
    elementType: "yes_no",
    questionText:
      "Do you identify with a particular cultural or ethnic background?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_cultural_background",
    elementType: "short_text",
    questionText: "Which?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_cultural_background_yn",
    showWhen: show("bsr_cultural_background_yn", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "bsr_language_other",
    elementType: "yes_no",
    questionText: "Do you speak a language other than English at home?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_language",
    elementType: "short_text",
    questionText: "Which language?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_language_other",
    showWhen: show("bsr_language_other", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "bsr_religion_yn",
    elementType: "yes_no",
    questionText: "Do you have a religion or spiritual practice?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "religion",
    elementType: "short_text",
    questionText: "Which?",
    groupLabel: "Ethnicity and religion",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_religion_yn",
    showWhen: show("bsr_religion_yn", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },

  // --- 2. Disability ---
  {
    elementKey: "disability",
    elementType: "yes_no",
    questionText: "Do you have a disability?",
    groupLabel: "Disability",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_disability_detail",
    elementType: "short_text",
    questionText: "Please describe",
    groupLabel: "Disability",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "disability",
    showWhen: show("disability", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "bsr_access_needs_yn",
    elementType: "yes_no",
    questionText:
      "Is there anything that would make it easier for you to attend?",
    groupLabel: "Disability",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: "For example wheelchair access, an interpreter, or written notes.",
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "access_needs",
    elementType: "short_text",
    questionText: "What would help?",
    groupLabel: "Disability",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "bsr_access_needs_yn",
    showWhen: show("bsr_access_needs_yn", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },

  // --- 3. Education ---
  {
    elementKey: "education_level",
    elementType: "radio",
    questionText: "What is the highest level of education you have completed?",
    groupLabel: "Education",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: opts(EDUCATION_LEVEL_OPTIONS.map((value) => ({ label: value, value }))),
  },
  {
    elementKey: "field_of_study",
    elementType: "short_text",
    questionText: "In what field or trade?",
    groupLabel: "Education",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "education_level",
    showWhen: show("education_level", ...EDUCATION_WITH_FIELD),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "currently_studying",
    elementType: "yes_no",
    questionText: "Are you studying at the moment?",
    groupLabel: "Education",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "studying_detail",
    elementType: "short_text",
    questionText: "What are you studying?",
    groupLabel: "Education",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "currently_studying",
    showWhen: show("currently_studying", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "study_interrupted",
    elementType: "yes_no",
    questionText: "Was your schooling or study ever interrupted?",
    groupLabel: "Education",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },

  // --- 4. Occupation and finance ---
  {
    elementKey: "work_status",
    elementType: "radio",
    questionText: "Which best describes your work at the moment?",
    groupLabel: "Occupation and finance",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: opts(
      WORK_STATUSES.map((value) => ({ label: WORK_STATUS_LABELS[value], value }))
    ),
  },
  {
    elementKey: "job_role",
    elementType: "short_text",
    questionText: "What is your occupation?",
    groupLabel: "Occupation and finance",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "work_status",
    showWhen: show("work_status", ...EMPLOYED_WORK_STATUSES),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "recent_job",
    elementType: "short_text",
    questionText: "What was your most recent job?",
    groupLabel: "Occupation and finance",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "work_status",
    showWhen: show("work_status", "unemployed", "unable_to_work"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "work_other",
    elementType: "short_text",
    questionText: "Please describe",
    groupLabel: "Occupation and finance",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: "work_status",
    showWhen: show("work_status", "other"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "hard_to_afford",
    elementType: "yes_no",
    questionText:
      "Do you have trouble affording everyday things, like food, medicine, transport or bills?",
    groupLabel: "Occupation and finance",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },

  // --- 5. Relationships ---
  {
    elementKey: "relationship_status",
    elementType: "radio",
    questionText: "What is your relationship status?",
    groupLabel: "Relationships",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: opts(
      CLIENT_RELATIONSHIP_STATUSES.map((value) => ({
        label: CLIENT_RELATIONSHIP_STATUS_LABELS[value],
        value,
      }))
    ),
  },
  {
    elementKey: "bsr_married_before",
    elementType: "yes_no",
    questionText: "Have you been married before?",
    groupLabel: "Relationships",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_other_past_relationships",
    elementType: "yes_no",
    questionText: "Have you had any other significant past relationships?",
    groupLabel: "Relationships",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText:
      "Only those that mattered to you, such as a de facto or other long-term partner. You don't need to list every relationship.",
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "bsr_has_children",
    elementType: "yes_no",
    questionText: "Do you have any children?",
    groupLabel: "Relationships",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },

  // --- 6. Living situation ---
  {
    elementKey: "lives_with",
    elementType: "checkbox",
    questionText: "Who lives with you?",
    groupLabel: "Living situation",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: "Tick all that apply.",
    listConfig: { exclusiveValues: ["alone"] },
    options: opts([
      { label: "A partner", value: "partner" },
      { label: "Children", value: "children" },
      { label: "Parents", value: "parents" },
      { label: "Brothers or sisters", value: "siblings" },
      { label: "Other family", value: "other_family" },
      { label: "Flatmates or friends", value: "flatmates_friends" },
      { label: "Someone else", value: "someone_else" },
      { label: "I live alone", value: "alone" },
    ]),
  },
  {
    elementKey: "housing_type",
    elementType: "radio",
    questionText: "What type of home do you live in?",
    groupLabel: "Living situation",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: opts(HOUSING_TYPE_OPTIONS.map((value) => ({ label: value, value }))),
  },
  {
    elementKey: "housing_security",
    elementType: "radio",
    questionText: "How secure is your housing?",
    groupLabel: "Living situation",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: opts(
      HOUSING_STABILITY_OPTIONS.map((value) => ({ label: value, value }))
    ),
  },

  // --- 7. Your history (v6: physical, substance, mental only; self-harm, trauma & lists are interview-only) ---
  {
    elementKey: "hist_physical",
    elementType: "yes_no",
    questionText: "Have you had problems with your physical health?",
    groupLabel: "Your history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText:
      "Nothing here is required. You can talk about anything in person instead.",
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "hist_substance",
    elementType: "yes_no",
    questionText: "Have you had an issue with alcohol or other drugs?",
    groupLabel: "Your history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },
  {
    elementKey: "hist_mental",
    elementType: "yes_no",
    questionText: "Have you had problems with your mental health?",
    groupLabel: "Your history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO,
  },

  // --- 8. Family history (unchanged) ---
  {
    elementKey: "bsr_fam_physical",
    elementType: "radio",
    questionText:
      "Has anyone in your family had problems with their physical health?",
    groupLabel: "Family history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO_NOT_SURE,
  },
  {
    elementKey: "fam_substance",
    elementType: "radio",
    questionText:
      "Has anyone in your family had an issue with alcohol or other drugs?",
    groupLabel: "Family history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO_NOT_SURE,
  },
  {
    elementKey: "fam_mental",
    elementType: "radio",
    questionText:
      "Has anyone in your family had problems with their mental health?",
    groupLabel: "Family history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: true,
    options: YES_NO_NOT_SURE,
  },
  {
    elementKey: "bsr_fam_other_events",
    elementType: "radio",
    questionText:
      "Have there been any other significant events in your family?",
    groupLabel: "Family history",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText:
      "For example a serious illness, a death, a separation, or someone harming themselves.",
    allowInPerson: true,
    options: YES_NO_NOT_SURE,
  },
]

export const BACKGROUND_SR_ELEMENTS: FormElement[] = DRAFTS.map((draft, index) => ({
  ...draft,
  displayOrder: (index + 1) * 10,
  options: draft.options ?? [],
  listConfig: draft.listConfig ?? null,
  allowInPerson: draft.allowInPerson ?? false,
}))

export const BACKGROUND_SR_ELEMENT_COUNT = BACKGROUND_SR_ELEMENTS.length

/** Labels for hard_to_afford checkbox options (legacy reference). */
export const HARD_TO_AFFORD_LABELS = NECESSITY_OPTION_LABELS

/** Lives-with checkbox labels for interview display. */
export const LIVES_WITH_SELF_REPORT_LABELS: Record<string, string> = {
  partner: "a partner",
  children: "children",
  parents: "parents",
  siblings: "brothers or sisters",
  other_family: "other family",
  flatmates_friends: "flatmates or friends",
  someone_else: "someone else",
  alone: "I live alone",
}
