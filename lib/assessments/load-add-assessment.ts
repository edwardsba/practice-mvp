"use server"

import { and, eq, sql } from "drizzle-orm"

import { assessmentDefinitions, assessmentElements, clients, sessionNotes } from "@/db/schema"
import { addAssessmentGroups } from "@/lib/assessments/add-assessment-rows"
import { sharedElementsOnly } from "@/lib/assessments/element-scope"
import { listScore } from "@/lib/assessments/list-score"
import { loadAssessmentResultsForClient } from "@/lib/assessments/load-results"
import { backgroundInterviewStatusLabel, chooseTodaysSessionNote, startAttachmentLine } from "@/lib/assessments/start-list"
import { requirePractitionerContext } from "@/lib/auth"
import { loadBackgroundInterviewCard } from "@/lib/client-background/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"
import { isUuid } from "@/lib/is-uuid"

/** What the Add assessment panel shows for one client (AS-7), or null when they aren't this practice's. */
export async function loadAddAssessment(clientId: string) {
  const context = await requirePractitionerContext()
  if (!isUuid(clientId)) return null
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

  const [definitions, notes, interview, results, send] = await Promise.all([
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
      .select({ sessionNoteId: sessionNotes.sessionNoteId, sessionDate: sessionNotes.sessionDate })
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
  const note = chooseTodaysSessionNote(notes, today)
  return {
    clientName: clientNameOnScreen(client),
    /** Whether what is started now goes with today's session note. */
    attachment: startAttachmentLine(note),
    groups: addAssessmentGroups({
      clientId,
      sessionNoteId: note?.sessionNoteId ?? null,
      definitions,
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
