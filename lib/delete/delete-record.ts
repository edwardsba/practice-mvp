/**
 * The only way to delete a record (DL.1).
 * whyBlocked and deleteRecord walk the same rules. Both take an open transaction.
 * A check that fails blocks the delete. It never counts as not in use.
 * After a record is removed, this returns success or throws so the transaction is undone.
 */

import { recordAudit } from "@/lib/audit/record"
import { db } from "@/lib/db"
import { DELETE_RULES } from "@/lib/delete/delete-rules"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import type { DeleteTx } from "@/lib/delete/delete-tx"
import { CHECK_FAILED } from "@/lib/delete/delete-wording"
import { InternalError } from "@/lib/ui/user-message"
import type { DeleteRecordResult, DraftOf, WhyBlockedResult } from "@/lib/delete/delete-types"
import { isVersionedKind, versionInUse } from "@/lib/documents/versions"

export type { DeleteRecordResult, WhyBlockedResult }
export type { DeleteTx }

export type DeleteRecordInput = {
  kind: DeleteKind
  id: string
  practiceId: string
  userId: string
  clientId?: string
  acknowledgeExtra?: boolean
  deletionReason?: string
}

async function walk(
  input: { kind: DeleteKind; id: string; practiceId: string; clientId?: string },
  tx: DeleteTx
): Promise<{ found: NonNullable<Awaited<ReturnType<(typeof DELETE_RULES)[DeleteKind]["find"]>>> | null; status: WhyBlockedResult }> {
  const rule = DELETE_RULES[input.kind]
  const found = await rule.find(tx, { id: input.id, practiceId: input.practiceId, clientId: input.clientId })
  if (!found) return { found: null, status: { blockedReason: rule.notFound, nameOnScreen: rule.nameOnScreen } }

  if (rule.finished?.isFinished(found)) {
    return { found, status: { blockedReason: rule.finished.wording, clientId: found.clientId, nameOnScreen: rule.nameOnScreen } }
  }

  if (rule.usedBy !== "nothing") {
    for (const check of rule.usedBy) {
      const n = await check.count(tx, found)
      if (!Number.isFinite(n)) throw new InternalError("Delete check failed.")
      if (n > 0) {
        return { found, status: { blockedReason: check.wording(n), clientId: found.clientId, nameOnScreen: rule.nameOnScreen } }
      }
    }
  }

  if (rule.asksAgain && (await rule.asksAgain.needed(tx, found))) {
    return {
      found,
      status: {
        extraConfirm: true,
        confirmationMessage: await rule.asksAgain.wording(tx, found),
        hasReports: rule.asksAgain.hasReports,
        clientId: found.clientId,
        nameOnScreen: rule.nameOnScreen,
      },
    }
  }

  return {
    found,
    status: {
      clientId: found.clientId,
      nameOnScreen: rule.nameOnScreen,
      draftOf: await draftOf(input.kind, found, tx),
    },
  }
}

/** A document that got this far is a draft. Another version may be the one in use. */
async function draftOf(
  kind: DeleteKind,
  found: { id: string; clientId?: string | null; practiceId: string },
  tx: DeleteTx
): Promise<DraftOf | undefined> {
  if (!isVersionedKind(kind) || !found.clientId) return undefined
  return { stays: await versionInUse(kind, { id: found.id, clientId: found.clientId }, found.practiceId, tx) }
}

export async function whyBlocked(
  input: { kind: DeleteKind; id: string; practiceId: string; clientId?: string },
  tx: DeleteTx
): Promise<WhyBlockedResult> {
  try {
    const walked = await walk(input, tx)
    return walked.status
  } catch {
    return { blockedReason: CHECK_FAILED, nameOnScreen: DELETE_RULES[input.kind].nameOnScreen }
  }
}

export async function deleteRecord(
  input: DeleteRecordInput,
  tx: DeleteTx
): Promise<DeleteRecordResult> {
  const rule = DELETE_RULES[input.kind]
  let walked: Awaited<ReturnType<typeof walk>>
  try {
    walked = await walk(input, tx)
  } catch {
    return { blockedReason: CHECK_FAILED }
  }
  if (!walked.found) return { error: rule.notFound }
  if (walked.status.blockedReason) return { blockedReason: walked.status.blockedReason, clientId: walked.found.clientId }

  if (walked.status.extraConfirm && !input.acknowledgeExtra) {
    return {
      hasReports: walked.status.hasReports,
      blockedReason: rule.asksAgain?.refusal ?? walked.status.blockedReason,
      clientId: walked.found.clientId,
    }
  }

  const removed = await rule.takeAway(tx, walked.found)
  const metadata =
    input.deletionReason || removed.restoredVersionId
      ? {
          ...(input.deletionReason ? { deletionReason: input.deletionReason } : {}),
          ...(removed.restoredVersionId ? { restoredVersionId: removed.restoredVersionId } : {}),
        }
      : undefined

  await recordAudit(tx, {
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: walked.found.clientId,
    ...rule.audit,
    entityId: walked.found.id,
    details: metadata,
  })

  return { success: true, clientId: walked.found.clientId, draftOf: walked.status.draftOf }
}

/** Undo still removes a claim through the shared delete. */
export async function deleteClaimRecord(
  input: { claimId: string; practiceId: string; userId: string; clientId: string },
  executor: DeleteTx | typeof db = db
): Promise<DeleteRecordResult> {
  const run = (tx: DeleteTx) =>
    deleteRecord(
      { kind: "claim", id: input.claimId, practiceId: input.practiceId, userId: input.userId, clientId: input.clientId },
      tx
    )
  if (executor === db) return db.transaction((tx) => run(tx))
  return run(executor as DeleteTx)
}
