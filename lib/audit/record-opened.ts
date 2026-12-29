import "server-only"

import { after } from "next/server"

import type { AuditDownloadKind, AuditViewKind } from "@/lib/audit/events"
import { recordAudit, recordAuditOnce } from "@/lib/audit/record"
import { db } from "@/lib/db"
import { logError } from "@/lib/log-error"

type SignedIn = { practiceId: string; userId: string }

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
      await recordAuditOnce(db, {
        ...view,
        practiceId: context.practiceId,
        userId: context.userId,
      })
    } catch (error) {
      logError("Failed to record a view in the audit log", error)
    }
  })
}

/** A PDF leaves the app. Every download counts, and one that can't be recorded isn't sent. */
export async function recordDownload(
  context: SignedIn,
  download: AuditDownloadKind & { clientId: string; entityId: string }
): Promise<void> {
  await recordAudit(db, {
    ...download,
    practiceId: context.practiceId,
    userId: context.userId,
  })
}
