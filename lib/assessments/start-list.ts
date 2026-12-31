/**
 * Pure helpers for the Add assessment panel and today's session note.
 */

import { hasOwnQuestions } from "@/lib/assessments/own-questions"
import { canCompleteInSharedForm } from "@/lib/assessments/practitioner-routes"

/** Fixed code for the Background interview in the Add assessment panel (AS-7, no DB definition). */
export const BACKGROUND_INTERVIEW_START_CODE = "BACKGROUND_INTERVIEW" as const
export const BACKGROUND_INTERVIEW_START_NAME = "Background interview" as const

export type BackgroundInterviewStartSummary = {
  inProgress: boolean
  lastCompletedAt: string | null
}

/**
 * Right-side grey status text for the Background interview row in Add assessment:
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
  /** Why it can't be sent, when it can't be started either (BTP without SMART goals). */
  cannotNote?: string
}

export type SessionNoteForStart = {
  sessionNoteId: string
  sessionDate: string
}

/**
 * Practitioner section: active, practitioner_completable, not client_completable,
 * with elements — sorted A–Z by code (ASQ, LRAMP, mse…).
 * Client section: every other active definition with elements, A–Z.
 * Client rows are enabled when canCompleteInSharedForm accepts them. A BTP has as
 * many questions as the client's treatment plan has SMART goals.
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
        cannotNote: !enabled && hasOwnQuestions(d.assessmentCode) ? "Needs a SMART goal in the treatment plan" : undefined,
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

/** Which session note one started now goes with: the one it's opened from, today's, or none. */
export function startAttachmentLine(note: "this" | "today" | null): string {
  if (!note) return "One you start now won't be attached to a session note."
  return `One you start now goes with ${note === "this" ? "this" : "today's"} session note.`
}
