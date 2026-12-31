/** The rows of the Add assessment panel (AS-7). Pure, so its rules can be tested. */

import { nicknameOf } from "@/lib/assessments/assessment-names"
import { buildPractitionerStartHref } from "@/lib/assessments/practitioner-routes"
import {
  BACKGROUND_INTERVIEW_START_CODE,
  BACKGROUND_INTERVIEW_START_NAME,
  buildStartAssessmentList,
  type StartListDefinition,
} from "@/lib/assessments/start-list"

export type AddAssessmentRow = {
  code: string
  name: string
  /** The grey line under the name. */
  hint?: string
  /** Where Start opens it, or the interview, which is started first. */
  start: { href: string } | { interview: true } | null
  /** An interview already begun. */
  resume?: boolean
  canSend: boolean
}

export type AddAssessmentGroup = { title: string; rows: AddAssessmentRow[] }

/** How many the client has had before come first. */
const USED_BEFORE = 5

export function addAssessmentGroups(input: {
  clientId: string
  sessionNoteId: string | null
  /** That note isn't saved yet (DP-12). */
  newNote?: { appointmentId: string | null }
  definitions: (Omit<StartListDefinition, "assessmentName"> & { nickname: string })[]
  /** Codes the send panel offers. */
  sendable: readonly string[]
  /** Newest first: what the client has had, and what to say about the last time. */
  lastDone: readonly { code: string; words: string }[]
  interviewStatus: string | null
}): AddAssessmentGroup[] {
  const { practitioner, client } = buildStartAssessmentList(
    input.definitions.map((row) => ({ ...row, assessmentName: nicknameOf(row) }))
  )
  const sendable = new Set(input.sendable)
  const lastDone = new Map(input.lastDone.map((item) => [item.code, item.words]))

  const rowOf = (row: (typeof client)[number]): AddAssessmentRow => {
    const canSend = sendable.has(row.assessmentCode)
    return {
      code: row.assessmentCode,
      name: row.assessmentName,
      hint: canSend || row.enabled ? lastDone.get(row.assessmentCode) : row.cannotNote,
      start: row.enabled
        ? {
            href: buildPractitionerStartHref({
              clientId: input.clientId,
              assessmentCode: row.assessmentCode,
              sessionNoteId: input.sessionNoteId,
              newNote: input.newNote,
            }),
          }
        : null,
      canSend,
    }
  }
  const byName = (a: AddAssessmentRow, b: AddAssessmentRow) => a.name.localeCompare(b.name, "en-AU")

  const yours: AddAssessmentRow[] = [
    {
      code: BACKGROUND_INTERVIEW_START_CODE,
      name: BACKGROUND_INTERVIEW_START_NAME,
      hint: input.interviewStatus ?? undefined,
      start: { interview: true },
      resume: input.interviewStatus === "In progress",
      canSend: false,
    },
    ...practitioner.map(rowOf).sort(byName),
  ]
  // One that can be neither sent nor started, and says nothing about why, isn't a choice.
  const theirs = client
    .map(rowOf)
    .filter((row) => row.canSend || row.start || row.hint)
    .sort(byName)

  const usable = new Map([...yours, ...theirs].filter((row) => row.canSend || row.start).map((row) => [row.code, row]))
  const before = input.lastDone.flatMap((item) => usable.get(item.code) ?? []).slice(0, USED_BEFORE)
  const first = new Set(before.map((row) => row.code))
  const rest = (rows: AddAssessmentRow[]) => rows.filter((row) => !first.has(row.code))
  return [
    { title: "Used before with this client", rows: before },
    { title: "Practitioner assessments", rows: rest(yours) },
    { title: "Client questionnaires", rows: rest(theirs) },
  ].filter((group) => group.rows.length > 0)
}

/** What can be done with the ticked rows, and what to say about them. */
export function whatNext(chosen: readonly AddAssessmentRow[]): {
  start: AddAssessmentRow | null
  send: boolean
  words: string
} {
  if (chosen.length === 0) return { start: null, send: false, words: "Tick what you need." }
  if (chosen.length === 1) {
    const [row] = chosen
    return { start: row!.start ? row! : null, send: row!.canSend, words: `${row!.name} chosen` }
  }
  const yours = chosen.filter((row) => !row.canSend).map((row) => row.name)
  if (yours.length === 0) {
    return { start: null, send: true, words: `${chosen.length} chosen, sent together in one email. To start one now, tick just that one.` }
  }
  const names = yours.length === 1 ? yours[0] : `${yours.slice(0, -1).join(", ")} and ${yours.at(-1)}`
  return {
    start: null,
    send: false,
    words: `${names} ${yours.length === 1 ? "is" : "are"} completed by you, one at a time. Untick the others to start.`,
  }
}
