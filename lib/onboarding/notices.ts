import "server-only"

import { after } from "next/server"
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm"

import { assessmentInstances, assessmentResults } from "@/db/schema"
import type { SignedIn } from "@/lib/audit/record-opened"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadCommunications, receivedHref } from "@/lib/communications/load"
import { formatDateTimeWithWeekday } from "@/lib/dates/format"
import { db } from "@/lib/db"
import { logError } from "@/lib/log-error"
import { NOTICE_WORDS } from "@/lib/onboarding/notice-words"

export type Notice = { id: string; clientName: string; words: string; sentIn: string; href: string }

/**
 * Everything sent in that nobody in the practice has opened yet, newest first (PG-11): the
 * new ones on the Communications list (PG-12).
 */
export async function loadNotices(practiceId: string): Promise<Notice[]> {
  const rows = await loadCommunications(practiceId, "new")
  return rows.map((row) => ({
    id: row.id,
    clientName: clientNameOnScreen({
      firstName: row.clientFirstName,
      preferredName: row.clientPreferredName,
      lastName: row.clientLastName,
    }),
    words: NOTICE_WORDS[row.code ?? ""] ?? row.type,
    sentIn: formatDateTimeWithWeekday(row.at),
    href: receivedHref(row),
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
