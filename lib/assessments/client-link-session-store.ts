/**
 * Database access for client link sessions (PV-11).
 * Stores only the SHA-256 hash of the session cookie.
 */

import { and, eq, isNull } from "drizzle-orm"

import {
  assessmentAccessLinks,
  clientLinkSessions,
} from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { recordEvent } from "@/lib/audit/record-opened"
import {
  currentClientLinkStepId,
  hashClientLinkSession,
  newClientLinkSessionValue,
  clientLinkSessionExpiry,
  type ClientLinkChainRow,
} from "@/lib/assessments/client-link-session"
import { hashAssessmentToken } from "@/lib/assessments/token"
import { db } from "@/lib/db"

export type ClientLinkInvalidReason = "expired" | "used"

export function accessLinkIsExpired(expiresAt: Date): boolean {
  return expiresAt.getTime() <= Date.now()
}

export async function recordInvalidClientLink(
  link: {
    assessmentAccessLinkId: string
    practiceId: string
    clientId: string
  },
  reason: ClientLinkInvalidReason
): Promise<void> {
  await recordEvent({
    practiceId: link.practiceId,
    clientId: link.clientId,
    userId: null,
    eventType: "assessment_link.invalid",
    entityType: "assessment_access_link",
    entityId: link.assessmentAccessLinkId,
    details: { reason },
  })
}

export async function findAccessLinkByRawToken(rawToken: string) {
  const tokenHash = hashAssessmentToken(rawToken)
  const [link] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.tokenHash, tokenHash))
    .limit(1)
  return link ?? null
}

async function loadChainRows(
  startId: string
): Promise<Map<string, ClientLinkChainRow>> {
  const rows = new Map<string, ClientLinkChainRow>()
  let currentId: string | null = startId
  const seen = new Set<string>()

  while (currentId && !seen.has(currentId)) {
    seen.add(currentId)
    const [row] = await db
      .select({
        assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
        nextAccessLinkId: assessmentAccessLinks.nextAccessLinkId,
        accessStatus: assessmentAccessLinks.accessStatus,
      })
      .from(assessmentAccessLinks)
      .where(eq(assessmentAccessLinks.assessmentAccessLinkId, currentId))
      .limit(1)
    if (!row) break
    rows.set(row.assessmentAccessLinkId, row)
    currentId = row.nextAccessLinkId
  }

  return rows
}

export async function resolveCurrentClientLinkStep(
  entryAccessLinkId: string
): Promise<string | null> {
  const rows = await loadChainRows(entryAccessLinkId)
  return currentClientLinkStepId(entryAccessLinkId, rows)
}

export async function chainHasUnsubmittedStep(
  entryAccessLinkId: string
): Promise<boolean> {
  return (await resolveCurrentClientLinkStep(entryAccessLinkId)) !== null
}

export async function laterUnsubmittedStepExists(
  accessLinkId: string
): Promise<boolean> {
  const [link] = await db
    .select({ nextAccessLinkId: assessmentAccessLinks.nextAccessLinkId })
    .from(assessmentAccessLinks)
    .where(eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId))
    .limit(1)
  if (!link?.nextAccessLinkId) return false
  return (await resolveCurrentClientLinkStep(link.nextAccessLinkId)) !== null
}

export async function createClientLinkSession(link: {
  assessmentAccessLinkId: string
  practiceId: string
  clientId: string
  expiresAt: Date
  openedAt: Date | null
}): Promise<{ rawValue: string; expiresAt: Date }> {
  const rawValue = newClientLinkSessionValue()
  const sessionHash = hashClientLinkSession(rawValue)
  const now = new Date()
  const expiresAt = clientLinkSessionExpiry(now, link.expiresAt)

  await db.transaction(async (tx) => {
    await tx
      .update(clientLinkSessions)
      .set({ endedAt: now })
      .where(
        and(
          eq(
            clientLinkSessions.entryAccessLinkId,
            link.assessmentAccessLinkId
          ),
          isNull(clientLinkSessions.endedAt)
        )
      )

    await tx.insert(clientLinkSessions).values({
      sessionHash,
      entryAccessLinkId: link.assessmentAccessLinkId,
      practiceId: link.practiceId,
      clientId: link.clientId,
      expiresAt,
    })

    if (!link.openedAt) {
      await tx
        .update(assessmentAccessLinks)
        .set({ openedAt: now, updatedAt: now })
        .where(
          eq(
            assessmentAccessLinks.assessmentAccessLinkId,
            link.assessmentAccessLinkId
          )
        )
      await recordAudit(tx, {
        practiceId: link.practiceId,
        userId: null,
        clientId: link.clientId,
        eventType: "assessment_link.opened",
        entityType: "assessment_access_link",
        entityId: link.assessmentAccessLinkId,
      })
    }
  })

  return { rawValue, expiresAt }
}

export type LiveClientLinkSession = {
  clientLinkSessionId: string
  entryAccessLinkId: string
  practiceId: string
  clientId: string
  expiresAt: Date
}

export async function loadLiveClientLinkSession(
  rawCookie: string | null | undefined
): Promise<LiveClientLinkSession | null> {
  if (!rawCookie || !/^[0-9a-f]{64}$/.test(rawCookie)) return null
  const sessionHash = hashClientLinkSession(rawCookie)
  const [session] = await db
    .select({
      clientLinkSessionId: clientLinkSessions.clientLinkSessionId,
      entryAccessLinkId: clientLinkSessions.entryAccessLinkId,
      practiceId: clientLinkSessions.practiceId,
      clientId: clientLinkSessions.clientId,
      expiresAt: clientLinkSessions.expiresAt,
      endedAt: clientLinkSessions.endedAt,
    })
    .from(clientLinkSessions)
    .where(eq(clientLinkSessions.sessionHash, sessionHash))
    .limit(1)

  if (!session) return null
  if (session.endedAt) return null
  if (accessLinkIsExpired(session.expiresAt)) return null

  return {
    clientLinkSessionId: session.clientLinkSessionId,
    entryAccessLinkId: session.entryAccessLinkId,
    practiceId: session.practiceId,
    clientId: session.clientId,
    expiresAt: session.expiresAt,
  }
}

export async function endClientLinkSession(
  clientLinkSessionId: string
): Promise<void> {
  await db
    .update(clientLinkSessions)
    .set({ endedAt: new Date() })
    .where(eq(clientLinkSessions.clientLinkSessionId, clientLinkSessionId))
}

export async function loadAccessLinkForSession(
  accessLinkId: string,
  practiceId: string,
  clientId: string
) {
  const [link] = await db
    .select()
    .from(assessmentAccessLinks)
    .where(
      and(
        eq(assessmentAccessLinks.assessmentAccessLinkId, accessLinkId),
        eq(assessmentAccessLinks.practiceId, practiceId),
        eq(assessmentAccessLinks.clientId, clientId)
      )
    )
    .limit(1)
  return link ?? null
}
