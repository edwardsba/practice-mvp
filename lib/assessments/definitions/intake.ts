/**
 * INTAKE client form (Round IN.2, AT-16).
 * One page, sections A to D. Answers are kept as given and also update the client record.
 */

import type { FormElement, FormOption } from "@/lib/assessments/form-rules"
import type { FormListConfig } from "@/lib/assessments/form-lists"

export const INTAKE_ASSESSMENT_CODE = "INTAKE"
export const INTAKE_FORMAL_NAME = "Intake form"
export const INTAKE_NICKNAME = "Intake"
export const INTAKE_CLIENT_FACING_NAME = "Your details"
export const INTAKE_CLIENT_LAYOUT = "one_page" as const
export const INTAKE_INSTRUCTIONS =
  "Your details help me look after you and arrange payment. The client agreement on the next page explains how they're kept and used."

export const INTAKE_PREFILL_FROM = [
  "client.first_name",
  "client.last_name",
  "client.phone",
  "client.email",
] as const

export type IntakePrefillFrom = (typeof INTAKE_PREFILL_FROM)[number]

const YES_NO: FormOption[] = [
  { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
  { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
]

function opts(pairs: Array<{ label: string; value: string }>): FormOption[] {
  return pairs.map((pair, index) => ({
    label: pair.label,
    value: pair.value,
    displayOrder: index + 1,
    scoreValue: 0,
  }))
}

function show(key: string, ...values: string[]) {
  return { key, in: values }
}

type ElementDraft = Omit<FormElement, "displayOrder" | "options"> & {
  options?: FormOption[]
  listConfig?: FormListConfig | null
  allowInPerson?: boolean
  /** Client-record source for an empty answer. Only the four intake fields use this. */
  prefillFrom?: IntakePrefillFrom
}

const DRAFTS: ElementDraft[] = [
  {
    elementKey: "in_first_name",
    elementType: "short_text",
    questionText: "First name",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: true,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    prefillFrom: "client.first_name",
  },
  {
    elementKey: "in_last_name",
    elementType: "short_text",
    questionText: "Last name",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: true,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    prefillFrom: "client.last_name",
  },
  {
    elementKey: "in_preferred_name",
    elementType: "short_text",
    questionText: "Preferred name",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: "What would you like to be called?",
  },
  {
    elementKey: "in_date_of_birth",
    elementType: "date",
    questionText: "Date of birth",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: true,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_phone",
    elementType: "short_text",
    questionText: "Mobile phone",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    prefillFrom: "client.phone",
  },
  {
    elementKey: "in_email",
    elementType: "short_text",
    questionText: "Email",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    prefillFrom: "client.email",
  },
  {
    elementKey: "in_address",
    elementType: "short_text",
    questionText: "Address",
    groupLabel: "About you",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: "Street, suburb, state and postcode",
  },
  {
    elementKey: "in_reminders",
    elementType: "yes_no",
    questionText: "Can I send you appointment reminders?",
    groupLabel: "About you",
    subgroupLabel: "Contact preferences",
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: false,
    options: YES_NO,
  },
  {
    elementKey: "in_pre_session",
    elementType: "yes_no",
    questionText: "Can I send you short questionnaires before sessions?",
    groupLabel: "About you",
    subgroupLabel: "Contact preferences",
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: false,
    options: YES_NO,
  },
  {
    elementKey: "in_funding",
    elementType: "checkbox",
    questionText: "How will your sessions be paid for?",
    groupLabel: "Funding",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: "Tick all that apply.",
    options: opts([
      { label: "Medicare, with a referral from my GP", value: "medicare" },
      { label: "NDIS", value: "ndis" },
      { label: "WorkCover or another insurance claim", value: "insurance_claim" },
      { label: "Private health insurance", value: "private_health" },
      { label: "I'll pay myself", value: "self" },
    ]),
  },
  {
    elementKey: "in_medicare_number",
    elementType: "short_text",
    questionText: "Medicare card number",
    groupLabel: "Funding",
    subgroupLabel: "Medicare",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "medicare"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_medicare_irn",
    elementType: "short_text",
    questionText: "IRN",
    groupLabel: "Funding",
    subgroupLabel: "Medicare",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "medicare"),
    requiredGroupKey: null,
    helpText: "Your IRN is the number beside your name on your card.",
  },
  {
    elementKey: "in_medicare_expiry",
    elementType: "short_text",
    questionText: "Expiry (MM/YYYY)",
    groupLabel: "Funding",
    subgroupLabel: "Medicare",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "medicare"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_ndis_number",
    elementType: "short_text",
    questionText: "NDIS number",
    groupLabel: "Funding",
    subgroupLabel: "NDIS",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "ndis"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_ndis_managed",
    elementType: "radio",
    questionText: "How is your plan managed?",
    groupLabel: "Funding",
    subgroupLabel: "NDIS",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "ndis"),
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: false,
    options: opts([
      { label: "By a plan manager", value: "plan_manager" },
      { label: "I manage it myself", value: "self_managed" },
    ]),
  },
  {
    elementKey: "in_plan_manager",
    elementType: "short_text",
    questionText: "Plan manager's name",
    groupLabel: "Funding",
    subgroupLabel: "NDIS",
    isRequired: false,
    parentElementKey: "in_ndis_managed",
    showWhen: show("in_ndis_managed", "plan_manager"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_claim_insurer",
    elementType: "short_text",
    questionText: "Insurer's name",
    groupLabel: "Funding",
    subgroupLabel: "Insurance claim",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "insurance_claim"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_claim_number",
    elementType: "short_text",
    questionText: "Claim or account number",
    groupLabel: "Funding",
    subgroupLabel: "Insurance claim",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "insurance_claim"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_health_fund",
    elementType: "short_text",
    questionText: "Health fund's name",
    groupLabel: "Funding",
    subgroupLabel: "Private health insurance",
    isRequired: false,
    parentElementKey: null,
    showWhen: show("in_funding", "private_health"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_emergency_contacts",
    elementType: "person_list",
    questionText: "Who should I contact in an emergency?",
    groupLabel: "Emergency contacts",
    subgroupLabel: null,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    listConfig: {
      addButtonLabel: "+ Add a contact",
      startEmpty: true,
      itemNoun: "Contact",
      fields: ["firstName", "role", "phone"],
      requiredForAdd: ["firstName", "phone"],
      labels: {
        firstName: "Name",
        role: "Relationship to you",
        phone: "Phone",
      },
    },
  },
  {
    elementKey: "in_medication",
    elementType: "yes_no",
    questionText: "Are you currently taking any medication?",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Medication",
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    allowInPerson: false,
    options: YES_NO,
  },
  {
    elementKey: "in_prescribers",
    elementType: "person_list",
    questionText: "Who prescribes your medication?",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Medication",
    isRequired: false,
    parentElementKey: "in_medication",
    showWhen: show("in_medication", "yes"),
    requiredGroupKey: null,
    helpText: null,
    listConfig: {
      addButtonLabel: "+ Add another",
      startEmpty: true,
      itemNoun: "Person",
      fields: ["firstName", "lastName", "role", "organisation"],
      requiredForAdd: ["lastName"],
      labels: {
        firstName: "First name",
        lastName: "Last name",
        role: "Profession",
        organisation: "Clinic or practice",
      },
      helps: {
        firstName: "If you know it",
      },
    },
  },
  {
    elementKey: "in_has_gp",
    elementType: "yes_no",
    questionText: "Do you have a GP?",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Your GP",
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText:
      "Only fill this in if your GP isn't the doctor who prescribes your medication.",
    allowInPerson: false,
    options: YES_NO,
  },
  {
    elementKey: "in_gp_name",
    elementType: "short_text",
    questionText: "Your GP's name",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Your GP",
    isRequired: false,
    parentElementKey: "in_has_gp",
    showWhen: show("in_has_gp", "yes"),
    requiredGroupKey: null,
    helpText: null,
    isActive: false,
  },
  {
    elementKey: "in_gp_first_name",
    elementType: "short_text",
    questionText: "GP's first name",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Your GP",
    isRequired: false,
    parentElementKey: "in_has_gp",
    showWhen: show("in_has_gp", "yes"),
    requiredGroupKey: null,
    helpText: "If you know it",
  },
  {
    elementKey: "in_gp_last_name",
    elementType: "short_text",
    questionText: "GP's last name",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Your GP",
    isRequired: false,
    parentElementKey: "in_has_gp",
    showWhen: show("in_has_gp", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_gp_clinic",
    elementType: "short_text",
    questionText: "GP clinic and suburb",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Your GP",
    isRequired: false,
    parentElementKey: "in_has_gp",
    showWhen: show("in_has_gp", "yes"),
    requiredGroupKey: null,
    helpText: null,
  },
  {
    elementKey: "in_other_professionals",
    elementType: "person_list",
    questionText: "Are any other health professionals involved in your care?",
    groupLabel: "Your doctors and health professionals",
    subgroupLabel: "Other health professionals",
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    listConfig: {
      addButtonLabel: "+ Add a professional",
      startEmpty: true,
      itemNoun: "Professional",
      fields: ["firstName", "lastName", "role", "organisation"],
      requiredForAdd: ["lastName"],
      labels: {
        firstName: "First name",
        lastName: "Last name",
        role: "Profession",
        organisation: "Clinic or practice",
      },
      helps: {
        firstName: "If you know it",
      },
    },
  },
]

export type IntakeElement = FormElement & {
  prefillFrom?: IntakePrefillFrom
}

export const INTAKE_ELEMENTS: IntakeElement[] = DRAFTS.map((draft, index) => ({
  ...draft,
  displayOrder: (index + 1) * 10,
  options: draft.options ?? [],
  listConfig: draft.listConfig ?? null,
  allowInPerson: draft.allowInPerson ?? false,
}))

export const INTAKE_PREFILL_BY_KEY: Record<string, IntakePrefillFrom> =
  Object.fromEntries(
    INTAKE_ELEMENTS.filter((element) => element.prefillFrom).map((element) => [
      element.elementKey,
      element.prefillFrom!,
    ])
  )
