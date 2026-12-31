"use server"

import { and, eq, sql } from "drizzle-orm"

import { assessmentDefinitions, assessmentElements, clients, sessionNotes } from "@/db/schema"
import { addAssessmentGroups } from "@/lib/assessments/add-assessment-rows"
import { sharedElementsOnly } from "@/lib/assessments/element-scope"
import { listScore } from "@/lib/assessments/list-score"
import { loadOwnQuestions } from "@/lib/assessments/load-new-form"
import { loadAssessmentResultsForClient } from "@/lib/assessments/load-results"
import { backgroundInterviewStatusLabel, chooseTodaysSessionNote, startAttachmentLine } from "@/lib/assessments/start-list"
import { hasOwnQuestions } from "@/lib/assessments/own-questions"
import { requirePractitionerContext } from "@/lib/auth"
import { loadBackgroundInterviewCard } from "@/lib/client-background/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"
import type { AssessmentNote } from "@/lib/navigation/panel-url"
import { isUuid } from "@/lib/is-uuid"

/** What the Add assessment panel shows for one client (AS-7), or null when they aren't this practice's. */
export async function loadAddAssessment(clientId: string, forNote: AssessmentNote | null = null) {
  const context = await requirePractitionerContext()
  if (!isUuid(clientId) || (forNote && !isUuid(forNote.id))) return null
  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
      email: clients.email,
    })
    .from(clients)
    .where(and(eq(clients.clientId, clientId), eq(clients.practiceId, context.practiceId), eq(clients.isActive, true)))
    .limit(1)
  if (!client) return null

  const [definitions, notes, interview, results, send, ownQuestions] = await Promise.all([
    db
      .select({
        assessmentCode: assessmentDefinitions.assessmentCode,
        nickname: assessmentDefinitions.nickname,
        clientCompletable: assessmentDefinitions.clientCompletable,
        practitionerCompletable: assessmentDefinitions.practitionerCompletable,
        isActive: assessmentDefinitions.isActive,
        elementCount: sql<number>`count(${assessmentElements.assessmentElementId})::int`,
      })
      .from(assessmentDefinitions)
      .leftJoin(
        assessmentElements,
        and(
          eq(assessmentElements.assessmentDefinitionId, assessmentDefinitions.assessmentDefinitionId),
          sharedElementsOnly(),
          eq(assessmentElements.isActive, true)
        )
      )
      .groupBy(assessmentDefinitions.assessmentDefinitionId),
    db
      .select({
        sessionNoteId: sessionNotes.sessionNoteId,
        sessionDate: sessionNotes.sessionDate,
        appointmentId: sessionNotes.appointmentId,
      })
      .from(sessionNotes)
      .where(
        and(
          eq(sessionNotes.clientId, clientId),
          eq(sessionNotes.practiceId, context.practiceId),
          eq(sessionNotes.isActive, true)
        )
      ),
    loadBackgroundInterviewCard(clientId, context.practiceId),
    loadAssessmentResultsForClient(clientId, context.practiceId),
    loadClientSendSetup({
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      client,
    }),
    loadOwnQuestions(clientId, context.practiceId),
  ])

  const lastDone = new Map<string, string>()
  for (const result of results) {
    if (lastDone.has(result.assessmentCode)) continue
    const score = listScore(result)
    lastDone.set(
      result.assessmentCode,
      [`Last done ${formatDate(result.assessmentDate)}`, score].filter(Boolean).join(" · ")
    )
  }

  const today = todayDateString()
  // A note that isn't saved yet is checked when the assessment creates it.
  const saved = forNote && notes.find((note) => note.sessionNoteId === forNote.id)
  if (forNote && !forNote.newNote && !saved) return null
  const sessionNoteId = forNote?.id ?? chooseTodaysSessionNote(notes, today)?.sessionNoteId ?? null
  return {
    clientName: clientNameOnScreen(client),
    /** The note's session. What is sent from the note is linked to it, so its results show there. */
    appointmentId: saved?.appointmentId ?? forNote?.newNote?.appointmentId ?? null,
    /** Which session note what is started now goes with. */
    attachment: startAttachmentLine(forNote ? "this" : sessionNoteId ? "today" : null),
    groups: addAssessmentGroups({
      clientId,
      sessionNoteId,
      newNote: forNote?.newNote,
      definitions: definitions.map((row) =>
        hasOwnQuestions(row.assessmentCode) ? { ...row, elementCount: ownQuestions.length } : row
      ),
      sendable: send.templateVariables ? send.defaultAssessments.map((item) => item.code) : [],
      lastDone: [...lastDone].map(([code, words]) => ({ code, words })),
      interviewStatus: backgroundInterviewStatusLabel({
        inProgress: Boolean(interview?.inProgress),
        lastCompletedAt: interview?.lastCompletedAt ?? null,
      }),
    }),
    send,
  }
}
