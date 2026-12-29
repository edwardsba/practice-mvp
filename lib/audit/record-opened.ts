import "server-only"

import { after } from "next/server"

import type { AuditDownloadKind, AuditViewKind } from "@/lib/audit/events"
import { recordAudit, recordAuditOnce, type AuditRecord } from "@/lib/audit/record"
import { db } from "@/lib/db"
import { logError } from "@/lib/log-error"

export type SignedIn = { practiceId: string; userId: string }

/** Something happened that changed no record: an email sent or skipped, a link refused. */
export async function recordEvent(record: AuditRecord): Promise<void> {
  await db.transaction((tx) => recordAudit(tx, record))
}

/**
 * A page opened one client's record. Runs after the page is sent, so it never
 * slows the page or stops it opening.
 */
export function recordView(
  context: SignedIn,
  view: AuditViewKind & { clientId: string; entityId: string }
): void {
  after(async () => {
    try {
      await db.transaction((tx) =>
        recordAuditOnce(tx, {
          ...view,
          practiceId: context.practiceId,
          userId: context.userId,
        })
      )
    } catch (error) {
      logError("Failed to record a view in the audit log", error)
    }
  })
}

/** A PDF leaves the app. Only `lib/pdf/send-pdf.ts` calls this, before it hands the PDF over. */
export async function recordDownload(
  context: SignedIn,
  download: AuditDownloadKind & { clientId: string; entityId: string }
): Promise<void> {
  await recordEvent({
    ...download,
    practiceId: context.practiceId,
    userId: context.userId,
  })
}
