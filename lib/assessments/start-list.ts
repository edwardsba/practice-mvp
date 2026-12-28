/**
 * Pure helpers for the Assessments › Start page list and today's session note.
 */

import { hasOwnQuestions } from "@/lib/assessments/own-questions"
import { canCompleteInSharedForm } from "@/lib/assessments/practitioner-routes"

/** Fixed code for the Background interview on the Start assessment page (AS-7, no DB definition). */
export const BACKGROUND_INTERVIEW_START_CODE = "BACKGROUND_INTERVIEW" as const
export const BACKGROUND_INTERVIEW_START_NAME = "Background interview" as const

export type BackgroundInterviewStartSummary = {
  inProgress: boolean
  lastCompletedAt: string | null
}

/**
 * Right-side grey status text for the Background interview row on Start assessment:
 * - "In progress" when an interview is in progress;
 * - "Completed {date}" for the latest completed one;
 * - null otherwise.
 */
export function backgroundInterviewStatusLabel(
  summary: BackgroundInterviewStartSummary | null | undefined
): string | null {
  if (summary?.inProgress) return "In progress"
  const completed = summary?.lastCompletedAt?.trim()
  if (completed) return `Completed ${completed}`
  return null
}

/**
 * Parse `?preselect=<code>` against the enabled rows on the Start page (PV-2: fixed codes only).
 * Returns the canonical assessmentCode when valid and enabled, or null when missing/unknown.
 */
export function parsePreselectCode(
  raw: string | string[] | null | undefined,
  rows: ReadonlyArray<Pick<StartListRow, "assessmentCode" | "enabled">>
): string | null {
  const first = Array.isArray(raw) ? raw[0] : raw
  const trimmed = typeof first === "string" ? first.trim() : ""
  if (!trimmed) return null
  const match = rows.find(
    (row) =>
      row.enabled &&
      row.assessmentCode.toLowerCase() === trimmed.toLowerCase()
  )
  return match?.assessmentCode ?? null
}

/**
 * Primary bottom-bar button wording on the Start assessment page when a row is selected (AS-7).
 */
export function startActionButtonLabel(input: {
  assessmentCode: string
  assessmentName: string
  backgroundInterviewInProgress?: boolean
}): string {
  if (input.assessmentCode === BACKGROUND_INTERVIEW_START_CODE) {
    return input.backgroundInterviewInProgress
      ? "Resume background interview"
      : "Start background interview"
  }
  return `Start ${input.assessmentName}`
}

export type StartListDefinition = {
  assessmentCode: string
  assessmentName: string
  clientCompletable: boolean
  practitionerCompletable: boolean
  elementCount: number
  isActive: boolean
}

export type StartListRow = {
  assessmentCode: string
  assessmentName: string
  enabled: boolean
  section: "practitioner" | "client"
  /** Shown instead of Start / Coming soon when set (e.g. BTP). */
  disabledNote?: string
}

export type SessionNoteForStart = {
  sessionNoteId: string
  sessionDate: string
}

/**
 * Practitioner section: active, practitioner_completable, not client_completable,
 * with elements — sorted A–Z by code (ASQ, LRAMP, mse…).
 * Client section: every other active definition with elements, A–Z.
 * Client rows are enabled when canCompleteInSharedForm accepts them; BTP stays
 * disabled with "Sent before sessions".
 */
export function buildStartAssessmentList(
  definitions: StartListDefinition[]
): { practitioner: StartListRow[]; client: StartListRow[] } {
  const withElements = definitions.filter(
    (d) => d.isActive && (d.elementCount > 0 || hasOwnQuestions(d.assessmentCode))
  )

  const practitioner = withElements
    .filter((d) => d.practitionerCompletable && !d.clientCompletable)
    .map(
      (d): StartListRow => ({
        assessmentCode: d.assessmentCode,
        assessmentName: d.assessmentName,
        enabled: true,
        section: "practitioner",
      })
    )
    .sort((a, b) =>
      a.assessmentCode.localeCompare(b.assessmentCode, "en", {
        sensitivity: "base",
      })
    )

  const practitionerCodes = new Set(practitioner.map((r) => r.assessmentCode))

  const client = withElements
    .filter((d) => !practitionerCodes.has(d.assessmentCode))
    .map((d): StartListRow => {
      const enabled = canCompleteInSharedForm({
        assessmentCode: d.assessmentCode,
        clientCompletable: d.clientCompletable,
        practitionerCompletable: d.practitionerCompletable,
        isActive: d.isActive,
        hasActiveElements: d.elementCount > 0,
      })
      return {
        assessmentCode: d.assessmentCode,
        assessmentName: d.assessmentName,
        enabled,
        section: "client",
        disabledNote: !enabled && hasOwnQuestions(d.assessmentCode) ? "Sent before sessions" : undefined,
      }
    })
    .sort((a, b) =>
      a.assessmentCode.localeCompare(b.assessmentCode, "en", {
        sensitivity: "base",
      })
    )

  return { practitioner, client }
}

/**
 * Attach to today's session note only when exactly one note exists for the
 * client with session_date = today (Sydney). Zero or two+ → no attachment.
 */
export function chooseTodaysSessionNote(
  notes: SessionNoteForStart[],
  todayDate: string
): SessionNoteForStart | null {
  const todays = notes.filter((note) => note.sessionDate === todayDate)
  if (todays.length !== 1) return null
  return todays[0]
}

export function startAttachmentLine(
  note: SessionNoteForStart | null,
  todayDate: string
): string {
  if (!note) return "Not attached to a session note"
  return `Will attach to today's session note (${todayDate})`
}
