import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm"

import { auditEvents } from "@/db/schema"
import {
  AUDIT_ONCE_MINUTES,
  auditDetailsToStore,
  type AuditDetails,
  type AuditEventKind,
} from "@/lib/audit/events"
import type { db } from "@/lib/db"

/**
 * The transaction that makes the change. The database itself has no
 * `rollback`, so passing it is a type error: an entry can't be saved apart
 * from its change. Something that changes nothing uses `recordEvent`.
 */
export type AuditTx = Pick<
  Parameters<Parameters<typeof db.transaction>[0]>[0],
  "insert" | "select" | "rollback"
>

export type AuditRecord = AuditEventKind & {
  practiceId: string
  /** Who did it. Null when a client or the app did it, not someone signed in. */
  userId: string | null
  /** The client it is about. Null for settings and shared contacts. */
  clientId: string | null
  entityId: string
  details?: AuditDetails
}

/**
 * The only way anything is written to the audit log (PV-12). Pass the
 * transaction that makes the change, so the two are saved together or not at all.
 */
export async function recordAudit(
  tx: AuditTx,
  record: AuditRecord | AuditRecord[]
): Promise<void> {
  const records = Array.isArray(record) ? record : [record]
  if (records.length === 0) return
  await tx.insert(auditEvents).values(
    records.map((item) => ({
      practiceId: item.practiceId,
      userId: item.userId,
      clientId: item.clientId,
      eventType: item.eventType,
      entityType: item.entityType,
      entityId: item.entityId,
      actorMetadataJson: auditDetailsToStore(item.details),
    }))
  )
}

/** For views and autosaves: the same person, record and event count once in 30 minutes. */
export async function recordAuditOnce(
  tx: AuditTx,
  record: AuditRecord
): Promise<void> {
  const [recent] = await tx
    .select({ auditEventId: auditEvents.auditEventId })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.entityId, record.entityId),
        eq(auditEvents.eventType, record.eventType),
        eq(auditEvents.practiceId, record.practiceId),
        record.userId
          ? eq(auditEvents.userId, record.userId)
          : isNull(auditEvents.userId),
        gt(
          auditEvents.createdAt,
          sql`now() - make_interval(mins => ${AUDIT_ONCE_MINUTES})`
        )
      )
    )
    .limit(1)
  if (recent) return
  await recordAudit(tx, record)
}

/** When these records were emailed, newest first. For emails kept without the document's name. */
export async function emailedTimes(
  tx: Pick<AuditTx, "select">,
  practiceId: string,
  entityIds: string[]
): Promise<{ entityId: string; at: Date }[]> {
  if (entityIds.length === 0) return []
  return tx
    .select({ entityId: auditEvents.entityId, at: auditEvents.createdAt })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.practiceId, practiceId),
        inArray(auditEvents.entityId, entityIds),
        sql`${auditEvents.eventType} like '%.emailed'`
      )
    )
    .orderBy(desc(auditEvents.createdAt))
}

/** True when this was recorded about this very record, such as a note started without the agreement. */
export async function wasRecorded(
  tx: Pick<AuditTx, "select">,
  wanted: { practiceId: string; clientId: string; entityId: string; eventType: AuditRecord["eventType"] }
): Promise<boolean> {
  const [found] = await tx
    .select({ auditEventId: auditEvents.auditEventId })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.practiceId, wanted.practiceId),
        eq(auditEvents.clientId, wanted.clientId),
        eq(auditEvents.entityId, wanted.entityId),
        eq(auditEvents.eventType, wanted.eventType)
      )
    )
    .limit(1)
  return Boolean(found)
}
