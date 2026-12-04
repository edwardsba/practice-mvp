/**
 * Pure rules for Background interview section 15 ("Current stressors", Round ST.3, AS-9).
 *
 * - Prefills from the client's latest practitioner-completed STRESSORS result (or blank when none).
 * - Compares against the client's latest client-completed STRESSORS result (FM-9a colours:
 *   none, grey skipped/in_person, purple empty, green match, yellow mismatch).
 * - Builds 13 InterviewSectionRow lines (no notes).
 * - Supports "Accept N client changes and confirm" for purple lines (never overwrites recorded values).
 * - Save plan:
 *     - First save with ≥ 1 answer → create a new practitioner-completed STRESSORS result dated the interview.
 *     - Saving again in the same interview → update only that interview's result.
 *     - Nothing answered + Confirm anyway → confirm without creating a result.
 *
 * Pure — no database, no DOM.
 */

import {
  STRESSORS_CATEGORIES,
  type StressorsCategoryKey,
} from "@/lib/assessments/definitions/stressors"
import { IN_PERSON_VALUE, type FormAnswers } from "@/lib/assessments/form-rules"
import type { YesNoInPerson } from "@/lib/background-questionnaire/types"
import {
  yesNoRowClientState,
  type InterviewSectionRow,
} from "@/lib/client-background/interview-section-rows"
import {
  PRACTICE_TIMEZONE,
  practiceLocalToUtc,
} from "@/lib/dates/practice-time"

export const INTERVIEW_STRESSORS_SECTION_NUMBER = 15 as const
export const INTERVIEW_STRESSORS_SECTION_ID = "current-stressors" as const

export type StressorYesNo = "yes" | "no" | null

export type InterviewStressorsState = {
  answers: Record<StressorsCategoryKey, StressorYesNo>
}

export type ClientStressorsAnswers = Partial<
  Record<StressorsCategoryKey, YesNoInPerson | null>
>

export type InterviewStressorsSectionModel = {
  rows: InterviewSectionRow[]
  unansweredCount: number
  toCheck: number
  /** Categories where client answered Yes/No and nothing is recorded yet (purple, one-tap Accept). */
  purpleKeys: StressorsCategoryKey[]
  warnings: string[]
  hasAnyAnswer: boolean
}

export type InterviewStressorsSavePlan =
  | { action: "none" }
  | { action: "create"; formAnswers: FormAnswers }
  | { action: "update"; existingResultId: string; formAnswers: FormAnswers }

export function emptyInterviewStressorsState(): InterviewStressorsState {
  const answers = {} as Record<StressorsCategoryKey, StressorYesNo>
  for (const category of STRESSORS_CATEGORIES) {
    answers[category.key] = null
  }
  return { answers }
}

export function isStressorsCategoryKey(
  value: unknown
): value is StressorsCategoryKey {
  return (
    typeof value === "string" &&
    STRESSORS_CATEGORIES.some((category) => category.key === value)
  )
}

/**
 * Prefill interview section 15 from a stored practitioner-completed STRESSORS result.
 * Blanks (and retired keys) stay blank; no prior practitioner result yields all-blank lines.
 */
export function prefillInterviewStressors(
  latestPractitionerAnswers: FormAnswers | null | undefined
): InterviewStressorsState {
  const state = emptyInterviewStressorsState()
  if (!latestPractitionerAnswers) return state

  for (const category of STRESSORS_CATEGORIES) {
    const raw = latestPractitionerAnswers[category.key]?.[0]
    if (raw === "yes") state.answers[category.key] = "yes"
    else if (raw === "no") state.answers[category.key] = "no"
  }
  return state
}

/**
 * Extract typed client answers from a client-completed STRESSORS result's FormAnswers.
 * Returns null when the client has no client-completed STRESSORS result.
 */
export function extractClientStressorsAnswers(
  latestClientAnswers: FormAnswers | null | undefined
): ClientStressorsAnswers | null {
  if (!latestClientAnswers) return null
  const out: ClientStressorsAnswers = {}
  for (const category of STRESSORS_CATEGORIES) {
    const raw = latestClientAnswers[category.key]?.[0]
    if (raw === "yes" || raw === "no" || raw === IN_PERSON_VALUE) {
      out[category.key] = raw
    } else {
      out[category.key] = null
    }
  }
  return out
}

/** Apply held Yes/No taps on top of a base state (preview only; never mutates base). */
export function applyHeldStressors(
  base: InterviewStressorsState,
  held: Partial<Record<StressorsCategoryKey, "yes" | "no">> | undefined
): InterviewStressorsState {
  if (!held || Object.keys(held).length === 0) return base
  const answers = { ...base.answers }
  for (const category of STRESSORS_CATEGORIES) {
    const tap = held[category.key]
    if (tap === "yes" || tap === "no") {
      answers[category.key] = tap
    }
  }
  return { answers }
}

/**
 * Apply "Accept N client changes and confirm" for purple lines only:
 * fills blank categories from the stored client result; never overwrites a recorded value.
 */
export function applyAcceptedClientStressors(
  state: InterviewStressorsState,
  clientAnswers: ClientStressorsAnswers | null | undefined,
  acceptKeys: readonly StressorsCategoryKey[]
): InterviewStressorsState {
  if (!clientAnswers || acceptKeys.length === 0) return state
  const answers = { ...state.answers }
  for (const key of acceptKeys) {
    if (answers[key] !== null) continue
    const clientVal = clientAnswers[key]
    if (clientVal === "yes" || clientVal === "no") {
      answers[key] = clientVal
    }
  }
  return { answers }
}

export function hasAnyStressorAnswer(state: InterviewStressorsState): boolean {
  return STRESSORS_CATEGORIES.some(
    (category) =>
      state.answers[category.key] === "yes" ||
      state.answers[category.key] === "no"
  )
}

/** Convert interview state to shared-form STRESSORS FormAnswers. */
export function interviewStressorsToFormAnswers(
  state: InterviewStressorsState
): FormAnswers {
  const out: FormAnswers = {}
  for (const category of STRESSORS_CATEGORIES) {
    const value = state.answers[category.key]
    if (value === "yes") out[category.key] = ["yes"]
    else if (value === "no") out[category.key] = ["no"]
  }
  return out
}

/**
 * Build the 13 shared InterviewSectionRow lines for interview section 15 (AS-9, FM-9).
 */
export function buildInterviewStressorsSectionModel(input: {
  state: InterviewStressorsState
  clientAnswers?: ClientStressorsAnswers | null
}): InterviewStressorsSectionModel {
  const hasSelfReport = input.clientAnswers != null
  const rows: InterviewSectionRow[] = []
  const warnings: string[] = []
  const purpleKeys: StressorsCategoryKey[] = []
  let unansweredCount = 0
  let toCheck = 0
  let hasAnyAnswer = false

  for (const category of STRESSORS_CATEGORIES) {
    const answer = input.state.answers[category.key]
    const recordedBool = answer === "yes" ? true : answer === "no" ? false : null
    if (recordedBool !== null) hasAnyAnswer = true

    const client = yesNoRowClientState({
      hasSelfReport,
      clientAnswer: input.clientAnswers?.[category.key],
      recorded: recordedBool,
    })

    const needsAnswer = recordedBool === null
    const needsCheck = client.kind === "empty" || client.kind === "different"

    if (client.kind === "empty") {
      purpleKeys.push(category.key)
    }

    if (needsAnswer) {
      unansweredCount += 1
      // Purple rows are accepted by "Accept N client changes and confirm"; non-purple blank rows warn.
      if (client.kind !== "empty") {
        warnings.push(`${category.label}: not answered`)
      }
    }
    if (client.kind === "different") {
      warnings.push(`${category.label}: different from the client`)
    }
    if (needsCheck) {
      toCheck += 1
    }

    rows.push({
      id: category.key,
      label: category.label,
      stillToAskLabel: category.label.toLowerCase(),
      recordedValue: answer === "yes" ? "Yes" : answer === "no" ? "No" : null,
      client,
      inlineYesNo: {
        key: category.key,
        recorded: recordedBool,
      },
      settled: !needsCheck,
      needsCheck,
      needsAnswer,
    })
  }

  return {
    rows,
    unansweredCount,
    toCheck,
    purpleKeys,
    warnings,
    hasAnyAnswer,
  }
}

/**
 * Convert an interview's startedAt timestamp to the noon-Sydney assessment_date
 * used by saved practitioner assessments on that calendar day.
 */
export function interviewDateToAssessmentTimestamp(startedAt: Date): Date {
  const dateStr = startedAt.toLocaleDateString("en-CA", {
    timeZone: PRACTICE_TIMEZONE,
  })
  const [year, month, day] = dateStr.split("-").map(Number)
  return practiceLocalToUtc(new Date(year, month - 1, day, 12, 0, 0, 0))
}

/**
 * Decide what saving section 15 in an interview does:
 * - Already saved once in this interview (`existingInterviewResultId` set) → update ONLY that result.
 * - First save with ≥ 1 answer (even unchanged prefilled answers) → create a new practitioner STRESSORS result.
 * - Nothing answered at all and no interview result yet → confirm without creating a result.
 */
export function planInterviewStressorsSave(input: {
  existingInterviewResultId: string | null | undefined
  state: InterviewStressorsState
}): InterviewStressorsSavePlan {
  const existingId = input.existingInterviewResultId?.trim() || null
  const formAnswers = interviewStressorsToFormAnswers(input.state)

  if (existingId) {
    return {
      action: "update",
      existingResultId: existingId,
      formAnswers,
    }
  }

  if (!hasAnyStressorAnswer(input.state)) {
    return { action: "none" }
  }

  return {
    action: "create",
    formAnswers,
  }
}
