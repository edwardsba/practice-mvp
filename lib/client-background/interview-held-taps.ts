/**
 * Held taps for two-button saving in the Background interview (FM-8, Round BR.2).
 *
 * Taps on client lines (Use, Use client's, Keep, Yes / No) are held in page
 * state until that section's Confirm button is pressed. Nothing saves in the
 * background; Discard drops all held taps. Pure — no database.
 */

import type { StressorsCategoryKey } from "@/lib/assessments/definitions/stressors"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  INTERVIEW_SECTIONS,
  setClientDecision,
  setItemAnswer,
  type InterviewAnswerValue,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import {
  applyClientField,
  interviewSectionNumberForClientField,
  type ClientFieldKey,
} from "@/lib/client-background/interview-client-fields"
import { INTERVIEW_STRESSORS_SECTION_NUMBER } from "@/lib/client-background/interview-stressors"
import {
  sanitizeEducation,
  sanitizeIdentity,
  sanitizeOccupation,
} from "@/lib/client-background/sanitize"
import type { Demographics } from "@/lib/client-background/types"

export const HELD_YES_NO_FIELD_KEYS = [
  "identity.bornInAustralia",
  "identity.disability",
  "education.currentlyStudying",
  "education.disruption",
  "occupation.financialConcerns",
] as const

export type HeldYesNoFieldKey = (typeof HELD_YES_NO_FIELD_KEYS)[number]

export function isHeldYesNoFieldKey(value: unknown): value is HeldYesNoFieldKey {
  return (
    typeof value === "string" &&
    (HELD_YES_NO_FIELD_KEYS as readonly string[]).includes(value)
  )
}

export type InterviewHeldTaps = {
  /** Unconfirmed Use / Use client's / Keep choices on sections 5–10. */
  clientChoices: Partial<Record<ClientFieldKey, "used" | "kept">>
  /** Unconfirmed Yes / No button taps on demographic Yes/No rows (sections 7–9). */
  yesNoFields: Partial<Record<HeldYesNoFieldKey, boolean>>
  /** Unconfirmed Yes / No (or heading) answers on sections 12–14. */
  itemAnswers: Record<string, InterviewAnswerValue>
  /** Unconfirmed Yes / No taps on section 15 (Current stressors, Round ST.2). */
  stressors?: Partial<Record<StressorsCategoryKey, "yes" | "no">>
}

export function emptyHeldTaps(): InterviewHeldTaps {
  return {
    clientChoices: {},
    yesNoFields: {},
    itemAnswers: {},
    stressors: {},
  }
}

export function hasAnyHeldTaps(held: InterviewHeldTaps): boolean {
  return (
    Object.keys(held.clientChoices).length > 0 ||
    Object.keys(held.yesNoFields).length > 0 ||
    Object.keys(held.itemAnswers).length > 0 ||
    Object.keys(held.stressors ?? {}).length > 0
  )
}

function sectionNumberForItemKey(itemKey: string): number | null {
  for (const section of INTERVIEW_SECTIONS) {
    if (section.items.some((item) => item.key === itemKey)) return section.number
  }
  return null
}

/** Extract only the held taps belonging to one section (sent on that section's Confirm). */
export function heldTapsForSection(
  held: InterviewHeldTaps,
  sectionNumber: number
): InterviewHeldTaps {
  const clientChoices: InterviewHeldTaps["clientChoices"] = {}
  for (const [key, choice] of Object.entries(held.clientChoices) as Array<
    [ClientFieldKey, "used" | "kept" | undefined]
  >) {
    if (!choice) continue
    if (interviewSectionNumberForClientField(key) === sectionNumber) {
      clientChoices[key] = choice
    }
  }

  const yesNoFields: InterviewHeldTaps["yesNoFields"] = {}
  for (const [key, value] of Object.entries(held.yesNoFields) as Array<
    [HeldYesNoFieldKey, boolean | undefined]
  >) {
    if (value === undefined) continue
    if (interviewSectionNumberForClientField(key) === sectionNumber) {
      yesNoFields[key] = value
    }
  }

  const itemAnswers: Record<string, InterviewAnswerValue> = {}
  for (const [key, value] of Object.entries(held.itemAnswers)) {
    if (sectionNumberForItemKey(key) === sectionNumber) {
      itemAnswers[key] = value
    }
  }

  const stressors: Partial<Record<StressorsCategoryKey, "yes" | "no">> =
    sectionNumber === INTERVIEW_STRESSORS_SECTION_NUMBER
      ? { ...(held.stressors ?? {}) }
      : {}

  return { clientChoices, yesNoFields, itemAnswers, stressors }
}

export function holdStressorAnswer(
  held: InterviewHeldTaps,
  categoryKey: StressorsCategoryKey,
  value: "yes" | "no"
): InterviewHeldTaps {
  return {
    ...held,
    stressors: {
      ...(held.stressors ?? {}),
      [categoryKey]: value,
    },
  }
}

export function holdClientChoice(
  held: InterviewHeldTaps,
  fieldKey: ClientFieldKey,
  choice: "used" | "kept"
): InterviewHeldTaps {
  return {
    ...held,
    clientChoices: {
      ...held.clientChoices,
      [fieldKey]: choice,
    },
  }
}

export function holdYesNoField(
  held: InterviewHeldTaps,
  fieldKey: HeldYesNoFieldKey,
  value: boolean,
  clientYesNo: boolean | null
): InterviewHeldTaps {
  const nextChoices = { ...held.clientChoices }
  if (clientYesNo !== null) {
    nextChoices[fieldKey] = value === clientYesNo ? "used" : "kept"
  }
  return {
    ...held,
    yesNoFields: {
      ...held.yesNoFields,
      [fieldKey]: value,
    },
    clientChoices: nextChoices,
  }
}

export function holdItemAnswer(
  held: InterviewHeldTaps,
  itemKey: string,
  value: InterviewAnswerValue
): InterviewHeldTaps {
  return {
    ...held,
    itemAnswers: {
      ...held.itemAnswers,
      [itemKey]: value,
    },
  }
}

export function clearHeldTapsForSection(
  held: InterviewHeldTaps,
  sectionNumber: number
): InterviewHeldTaps {
  const clientChoices: InterviewHeldTaps["clientChoices"] = {}
  for (const [key, choice] of Object.entries(held.clientChoices) as Array<
    [ClientFieldKey, "used" | "kept" | undefined]
  >) {
    if (!choice) continue
    if (interviewSectionNumberForClientField(key) !== sectionNumber) {
      clientChoices[key] = choice
    }
  }

  const yesNoFields: InterviewHeldTaps["yesNoFields"] = {}
  for (const [key, value] of Object.entries(held.yesNoFields) as Array<
    [HeldYesNoFieldKey, boolean | undefined]
  >) {
    if (value === undefined) continue
    if (interviewSectionNumberForClientField(key) !== sectionNumber) {
      yesNoFields[key] = value
    }
  }

  const itemAnswers: Record<string, InterviewAnswerValue> = {}
  for (const [key, value] of Object.entries(held.itemAnswers)) {
    if (sectionNumberForItemKey(key) !== sectionNumber) {
      itemAnswers[key] = value
    }
  }

  const stressors: Partial<Record<StressorsCategoryKey, "yes" | "no">> =
    sectionNumber === INTERVIEW_STRESSORS_SECTION_NUMBER
      ? {}
      : { ...(held.stressors ?? {}) }

  return { clientChoices, yesNoFields, itemAnswers, stressors }
}

/** Apply a single held Yes/No boolean value to a demographics object (pure). */
export function applyYesNoFieldValue(
  demographics: Demographics,
  fieldKey: HeldYesNoFieldKey,
  value: boolean
): Demographics {
  switch (fieldKey) {
    case "identity.bornInAustralia":
      return {
        ...demographics,
        identity: sanitizeIdentity({
          ...demographics.identity,
          bornInAustralia: value,
          countryOfBirth: value ? "" : demographics.identity.countryOfBirth,
          ageOnArrival: value ? null : demographics.identity.ageOnArrival,
        }),
      }
    case "identity.disability":
      return {
        ...demographics,
        identity: sanitizeIdentity({
          ...demographics.identity,
          disability: value,
          disabilityDetail: value ? demographics.identity.disabilityDetail : "",
        }),
      }
    case "education.currentlyStudying":
      return {
        ...demographics,
        education: sanitizeEducation({
          ...demographics.education,
          currentlyStudying: value,
          currentlyStudyingDetail: value ? demographics.education.currentlyStudyingDetail : "",
        }),
      }
    case "education.disruption":
      return {
        ...demographics,
        education: sanitizeEducation({
          ...demographics.education,
          disruption: value,
          disruptionDetail: value ? demographics.education.disruptionDetail : "",
        }),
      }
    case "occupation.financialConcerns":
      return {
        ...demographics,
        occupation: sanitizeOccupation({
          ...demographics.occupation,
          financialConcerns: value,
        }),
      }
  }
}

/**
 * Preview demographics with held taps applied on screen (never saved until Confirm).
 * Applies "used" client choices first (in stable key order, so workStatus runs
 * before role), then explicit Yes/No taps.
 */
export function applyHeldTapsToDemographics(
  demographics: Demographics,
  held: InterviewHeldTaps,
  suggestions: ClientBackgroundSuggestions | null | undefined
): Demographics {
  let next = demographics
  for (const [fieldKey, choice] of Object.entries(held.clientChoices) as Array<
    [ClientFieldKey, "used" | "kept" | undefined]
  >) {
    if (choice !== "used") continue
    const applied = applyClientField(fieldKey, suggestions, next)
    if (applied.ok) next = applied.demographics
  }
  for (const [fieldKey, value] of Object.entries(held.yesNoFields) as Array<
    [HeldYesNoFieldKey, boolean | undefined]
  >) {
    if (value === undefined) continue
    next = applyYesNoFieldValue(next, fieldKey, value)
  }
  return next
}

/** Preview InterviewAnswersJson with held decisions and item answers applied on screen. */
export function applyHeldTapsToAnswers(
  answers: InterviewAnswersJson,
  held: InterviewHeldTaps,
  at = "held"
): InterviewAnswersJson {
  let next = answers
  for (const [fieldKey, choice] of Object.entries(held.clientChoices) as Array<
    [ClientFieldKey, "used" | "kept" | undefined]
  >) {
    if (!choice) continue
    next =
      choice === "kept"
        ? setClientDecision(next, fieldKey, "kept", at)
        : setClientDecision(next, fieldKey, "used", at)
  }
  for (const [itemKey, value] of Object.entries(held.itemAnswers)) {
    next = setItemAnswer(next, itemKey, value)
  }
  return next
}
