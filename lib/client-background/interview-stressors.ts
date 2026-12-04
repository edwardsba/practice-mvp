/**
 * Pure rules for Background interview section 15 ("Current stressors", Round ST.2).
 *
 * - Prefills from the client's latest STRESSORS assessment result (or blank when none).
 * - Builds 10 InterviewSectionRow lines (using the shared row model, structured so ST.3
 *   client self-report answers drive FM-9a colours without restructuring).
 * - Computes unanswered count, FM-11 warnings, and the save plan:
 *     - First save with ≥ 1 answer → create a new STRESSORS result dated the interview's date.
 *     - Saving again in the same interview → update only that interview's result.
 *     - Nothing answered + Confirm anyway → confirm without creating a result.
 *
 * Pure — no database, no DOM.
 */

import {
  STRESSORS_CATEGORIES,
  type StressorsCategoryKey,
} from "@/lib/assessments/definitions/stressors"
import type { FormAnswers } from "@/lib/assessments/form-rules"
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
  notes: Record<StressorsCategoryKey, string>
}

export type InterviewStressorsSectionModel = {
  rows: InterviewSectionRow[]
  unansweredCount: number
  toCheck: number
  warnings: string[]
  hasAnyAnswer: boolean
}

export type InterviewStressorsSavePlan =
  | { action: "none" }
  | { action: "create"; formAnswers: FormAnswers }
  | { action: "update"; existingResultId: string; formAnswers: FormAnswers }

export function emptyInterviewStressorsState(): InterviewStressorsState {
  const answers = {} as Record<StressorsCategoryKey, StressorYesNo>
  const notes = {} as Record<StressorsCategoryKey, string>
  for (const category of STRESSORS_CATEGORIES) {
    answers[category.key] = null
    notes[category.key] = ""
  }
  return { answers, notes }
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
 * Prefill interview section 15 from a stored STRESSORS result's FormAnswers.
 * Blanks stay blank; no prior result yields all-blank lines.
 */
export function prefillInterviewStressors(
  latestAnswers: FormAnswers | null | undefined
): InterviewStressorsState {
  const state = emptyInterviewStressorsState()
  if (!latestAnswers) return state

  for (const category of STRESSORS_CATEGORIES) {
    const raw = latestAnswers[category.key]?.[0]
    if (raw === "yes") {
      state.answers[category.key] = "yes"
      state.notes[category.key] = (latestAnswers[category.noteKey]?.[0] ?? "").trim()
    } else if (raw === "no") {
      state.answers[category.key] = "no"
      state.notes[category.key] = ""
    }
  }
  return state
}

/** Sanitize an untrusted stressors draft from the section form panel (FM-12/FM-13). */
export function sanitizeInterviewStressorsState(
  raw: unknown
): InterviewStressorsState {
  const state = emptyInterviewStressorsState()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return state

  const obj = raw as Record<string, unknown>
  const rawAnswers =
    obj.answers && typeof obj.answers === "object" && !Array.isArray(obj.answers)
      ? (obj.answers as Record<string, unknown>)
      : {}
  const rawNotes =
    obj.notes && typeof obj.notes === "object" && !Array.isArray(obj.notes)
      ? (obj.notes as Record<string, unknown>)
      : {}

  for (const category of STRESSORS_CATEGORIES) {
    const value = rawAnswers[category.key]
    if (value === "yes") {
      state.answers[category.key] = "yes"
      const note = rawNotes[category.key]
      state.notes[category.key] = typeof note === "string" ? note.trim() : ""
    } else if (value === "no") {
      state.answers[category.key] = "no"
      state.notes[category.key] = ""
    }
  }
  return state
}

/** Apply held Yes/No taps on top of a base state (preview only; never mutates base). */
export function applyHeldStressors(
  base: InterviewStressorsState,
  held: Partial<Record<StressorsCategoryKey, "yes" | "no">> | undefined
): InterviewStressorsState {
  if (!held || Object.keys(held).length === 0) return base
  const answers = { ...base.answers }
  const notes = { ...base.notes }
  for (const category of STRESSORS_CATEGORIES) {
    const tap = held[category.key]
    if (tap === "yes" || tap === "no") {
      answers[category.key] = tap
      if (tap === "no") notes[category.key] = ""
    }
  }
  return { answers, notes }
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
    if (value === "yes") {
      out[category.key] = ["yes"]
      const note = state.notes[category.key]?.trim() ?? ""
      if (note) out[category.noteKey] = [note]
    } else if (value === "no") {
      out[category.key] = ["no"]
    }
  }
  return out
}

/**
 * Build the 10 shared InterviewSectionRow lines for interview section 15.
 * Ready for ST.3 client self-report answers via `clientAnswers`.
 */
export function buildInterviewStressorsSectionModel(input: {
  state: InterviewStressorsState
  clientAnswers?: Partial<Record<StressorsCategoryKey, YesNoInPerson | null>> | null
}): InterviewStressorsSectionModel {
  const hasSelfReport = Boolean(input.clientAnswers)
  const rows: InterviewSectionRow[] = []
  const warnings: string[] = []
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

    if (needsAnswer) {
      unansweredCount += 1
      warnings.push(`${category.label}: not answered`)
    }
    if (needsCheck) {
      toCheck += 1
    }

    const note =
      answer === "yes" ? input.state.notes[category.key]?.trim() || null : null

    rows.push({
      id: category.key,
      label: category.label,
      stillToAskLabel: category.label.toLowerCase(),
      recordedValue: answer === "yes" ? "Yes" : answer === "no" ? "No" : null,
      note,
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
 * - First save with ≥ 1 answer (even unchanged prefilled answers) → create a new STRESSORS result.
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
