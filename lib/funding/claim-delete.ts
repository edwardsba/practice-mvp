/**
 * The existing claim delete check and soft delete, without the claims-page redirect.
 * Undo uses this so a linked claim is removed the same way as Delete on the claim.
 */

import { and, eq } from "drizzle-orm"

import { claims } from "@/db/schema"
import {
  countActiveAppointmentsLinkedToClaim,
  countActiveFundingApprovalsForClaim,
  logDeleteAuditEvent,
  performSoftDelete,
} from "@/lib/delete/delete-utils"
import { db } from "@/lib/db"

export async function claimDeleteStatus(
  claimId: string,
  practiceId: string
): Promise<{ blockedReason?: string }> {
  const [claim] = await db
    .select({ claimId: claims.claimId })
    .from(claims)
    .where(and(eq(claims.claimId, claimId), eq(claims.practiceId, practiceId)))
    .limit(1)
  if (!claim) return { blockedReason: "Claim not found." }

  const approvalCount = await countActiveFundingApprovalsForClaim(claimId, practiceId)
  if (approvalCount > 0) {
    return {
      blockedReason: `Cannot delete: ${approvalCount} active funding approvals use this claim.`,
    }
  }

  const appointmentCount = await countActiveAppointmentsLinkedToClaim(claimId, practiceId)
  if (appointmentCount > 0) {
    return {
      blockedReason: `Cannot delete: ${appointmentCount} active appointments are linked to funding approvals using this claim.`,
    }
  }

  return {}
}

export async function deleteClaimRecord(input: {
  claimId: string
  practiceId: string
  userId: string
  clientId: string
}): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const status = await claimDeleteStatus(input.claimId, input.practiceId)
  if (status.blockedReason) return { blockedReason: status.blockedReason }

  const result = await performSoftDelete({
    table: claims,
    id: input.claimId,
    idField: claims.claimId,
    practiceId: input.practiceId,
    practiceIdField: claims.practiceId,
  })
  if (!result.success) {
    return { error: result.error ?? "Unable to delete claim." }
  }

  await logDeleteAuditEvent({
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: input.clientId,
    eventType: "claim.deleted",
    entityType: "claim",
    entityId: input.claimId,
  })
  return { success: true }
}
