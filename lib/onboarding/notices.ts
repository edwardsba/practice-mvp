import "server-only"

import { after } from "next/server"
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"

import { assessmentDefinitions, assessmentInstances, assessmentResults, clients } from "@/db/schema"
import type { SignedIn } from "@/lib/audit/record-opened"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateTimeWithWeekday } from "@/lib/dates/format"
import { db } from "@/lib/db"
import { logError } from "@/lib/log-error"

/**
 * What a client sends in once, and how Notifications says it (PG-11). Questionnaires before
 * a session are not here: they come every time, and show with the appointment.
 */
const WORDS: Record<string, string> = {
  INTAKE: "Completed the intake",
  AGREEMENT: "Accepted the agreement",
  BACKGROUND_SR: "Completed the background questionnaire",
}

export type Notice = { id: string; clientName: string; words: string; sentIn: string; href: string }

/** Everything sent in that nobody in the practice has opened yet, newest first. */
export async function loadNotices(practiceId: string): Promise<Notice[]> {
  const rows = await db
    .select({
      id: assessmentInstances.assessmentInstanceId,
      clientId: assessmentInstances.clientId,
      submittedAt: assessmentInstances.submittedAt,
      code: assessmentDefinitions.assessmentCode,
      resultId: assessmentResults.assessmentResultId,
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
    )
    .innerJoin(clients, eq(clients.clientId, assessmentInstances.clientId))
    .leftJoin(
      assessmentResults,
      eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId)
    )
    .where(
      and(
        eq(assessmentInstances.practiceId, practiceId),
        eq(clients.isActive, true),
        isNotNull(assessmentInstances.submittedAt),
        isNull(assessmentInstances.noticeSeenAt),
        inArray(assessmentDefinitions.assessmentCode, Object.keys(WORDS))
      )
    )
    .orderBy(desc(assessmentInstances.submittedAt))
  return rows.map((row) => ({
    id: row.id,
    clientName: clientNameOnScreen(row),
    words: WORDS[row.code]!,
    sentIn: formatDateTimeWithWeekday(row.submittedAt),
    // An agreement has no answers to open. Its line opens the client's page, and says which it was.
    href:
      row.code !== "AGREEMENT" && row.resultId
        ? `/clients/${row.clientId}/results/${row.resultId}`
        : `/clients/${row.clientId}?notice=${row.id}`,
  }))
}

/**
 * It was opened, so it leaves Notifications: the answers on their own page, from wherever,
 * or the line itself when it only leads to the client's page. Passing through the client's
 * page clears nothing. After the page is sent, like `recordView`.
 */
export function noticeSeen(
  context: SignedIn,
  seen: { clientId: string; resultId: string } | { clientId: string; noticeId: string }
): void {
  after(async () => {
    try {
      const wanted =
        "resultId" in seen
          ? db
              .select({ id: assessmentResults.assessmentInstanceId })
              .from(assessmentResults)
              .where(
                and(
                  eq(assessmentResults.assessmentResultId, seen.resultId),
                  eq(assessmentResults.practiceId, context.practiceId)
                )
              )
          : [seen.noticeId]
      await db
        .update(assessmentInstances)
        .set({ noticeSeenAt: new Date() })
        .where(
          and(
            inArray(assessmentInstances.assessmentInstanceId, wanted),
            eq(assessmentInstances.clientId, seen.clientId),
            eq(assessmentInstances.practiceId, context.practiceId),
            isNotNull(assessmentInstances.submittedAt),
            isNull(assessmentInstances.noticeSeenAt)
          )
        )
    } catch (error) {
      logError("Failed to mark a notification as seen", error)
    }
  })
}
