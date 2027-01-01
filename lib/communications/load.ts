import "server-only"

import { and, desc, eq, exists, inArray, isNotNull, sql, type SQL } from "drizzle-orm"
import { unionAll } from "drizzle-orm/pg-core"

import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  clients,
  communications,
} from "@/db/schema"
import type { CommunicationFilter } from "@/lib/communications/filters"
import { db } from "@/lib/db"
import { rowsAsked, rowsInAll, searchIn, type ListAsk } from "@/lib/lists/search"
import { NOTICE_CODES } from "@/lib/onboarding/notice-words"

/**
 * Everything sent to clients and everything they sent in, newest first (PG-12): every email,
 * sent or failed, and every form a client completed themselves. Which form and when, never an
 * answer. The practice's list, a client's own page and Notifications on Home all read this.
 */
export async function loadCommunications(
  practiceId: string,
  filter: CommunicationFilter | "new" = "all",
  clientId?: string,
  ask?: ListAsk
) {
  const isNew = sql<boolean>`(${assessmentInstances.noticeSeenAt} is null and ${inArray(assessmentDefinitions.assessmentCode, NOTICE_CODES)})`
  const sent = db
    .select({
      id: communications.communicationId,
      clientId: communications.clientId,
      at: communications.sentAt,
      kind: sql<"sent" | "received">`'sent'::text`.as("kind"),
      /** The kind of email, or the form's name. */
      type: sql<string>`${communications.templateType}`.as("type"),
      status: sql<string>`${communications.status}`.as("shown_status"),
      toEmail: sql<string | null>`${communications.toEmail}`.as("shown_to"),
      subject: sql<string | null>`${communications.subject}`.as("shown_subject"),
      code: sql<string | null>`null::text`.as("code"),
      resultId: sql<string | null>`null::uuid`.as("result_id"),
    })
    .from(communications)
    .where(
      and(
        eq(communications.practiceId, practiceId),
        clientId ? eq(communications.clientId, clientId) : undefined,
        filter === "all" || filter === "sent" ? undefined : sql`false`
      )
    )
  const received = db
    .select({
      id: assessmentInstances.assessmentInstanceId,
      clientId: assessmentInstances.clientId,
      at: sql<Date>`${assessmentInstances.submittedAt}`.as("sent_at"),
      kind: sql<"sent" | "received">`'received'::text`.as("kind"),
      type: sql<string>`${assessmentDefinitions.nickname}`.as("type"),
      status: sql<string>`case when ${isNew} then 'new' else 'received' end`.as("shown_status"),
      toEmail: sql<string | null>`null::text`.as("shown_to"),
      subject: sql<string | null>`null::text`.as("shown_subject"),
      code: sql<string | null>`${assessmentDefinitions.assessmentCode}`.as("code"),
      resultId: sql<string | null>`${db
        .select({ id: assessmentResults.assessmentResultId })
        .from(assessmentResults)
        .where(eq(assessmentResults.assessmentInstanceId, assessmentInstances.assessmentInstanceId))
        .limit(1)}`.as("result_id"),
    })
    .from(assessmentInstances)
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
    )
    .where(
      and(
        eq(assessmentInstances.practiceId, practiceId),
        isNotNull(assessmentInstances.submittedAt),
        sentInByClient(),
        clientId ? eq(assessmentInstances.clientId, clientId) : undefined,
        filter === "sent" ? sql`false` : filter === "new" ? isNew : undefined
      )
    )
  const history = unionAll(sent, received).as("history")

  return db
    .select({
      rowsInAll,
      id: history.id,
      clientId: history.clientId,
      at: history.at,
      kind: history.kind,
      type: history.type,
      status: history.status,
      toEmail: history.toEmail,
      subject: history.subject,
      code: history.code,
      resultId: history.resultId,
      clientFirstName: clients.firstName,
      clientPreferredName: clients.preferredName,
      clientLastName: clients.lastName,
    })
    .from(history)
    .innerJoin(clients, eq(clients.clientId, history.clientId))
    .where(
      and(
        eq(clients.isActive, true),
        searchIn(ask?.search, clients.firstName, clients.preferredName, clients.lastName)
      )
    )
    .orderBy(desc(history.at), desc(history.id))
    .limit(rowsAsked(ask))
}

/** The client did it themselves, through their own link, on any device. */
function sentInByClient(): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(assessmentAccessLinks)
      .where(
        and(
          eq(assessmentAccessLinks.assessmentInstanceId, assessmentInstances.assessmentInstanceId),
          isNotNull(assessmentAccessLinks.submittedAt)
        )
      )
  )
}

export type CommunicationListRow = Awaited<ReturnType<typeof loadCommunications>>[number]

/** What the client sent in, opened. An agreement has no answers, so it opens the client's page, and says which it was. */
export function receivedHref(row: { clientId: string; id: string; code: string | null; resultId: string | null }): string {
  return row.code !== "AGREEMENT" && row.resultId
    ? `/clients/${row.clientId}/results/${row.resultId}`
    : `/clients/${row.clientId}?notice=${row.id}`
}

/** One email, with its words. */
export async function loadEmail(communicationId: string, practiceId: string) {
  const [row] = await db
    .select({
      sentAt: communications.sentAt,
      templateType: communications.templateType,
      toEmail: communications.toEmail,
      ccEmail: communications.ccEmail,
      bccEmail: communications.bccEmail,
      subject: communications.subject,
      messageText: communications.messageText,
      status: communications.status,
      errorMessage: communications.errorMessage,
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
    })
    .from(communications)
    .innerJoin(clients, eq(clients.clientId, communications.clientId))
    .where(
      and(
        eq(communications.communicationId, communicationId),
        eq(communications.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  return row ?? null
}
