/**
 * The existing claim delete check and soft delete, without the claims-page redirect.
 * Undo uses this so a linked claim is removed the same way as Delete on the claim.
 */

import { and, count, eq, sql } from "drizzle-orm"

import { appointments, auditEvents, claims, fundingApprovals } from "@/db/schema"
import {
  countActiveAppointmentsLinkedToClaim,
  countActiveFundingApprovalsForClaim,
  logDeleteAuditEvent,
  performSoftDelete,
} from "@/lib/delete/delete-utils"
import { db } from "@/lib/db"

/** A database handle or an open transaction. */
export type ClaimDeleteExecutor = typeof db

export async function claimDeleteStatus(
  claimId: string,
  practiceId: string,
  executor: ClaimDeleteExecutor = db
): Promise<{ blockedReason?: string }> {
  const [claim] = await executor
    .select({ claimId: claims.claimId })
    .from(claims)
    .where(and(eq(claims.claimId, claimId), eq(claims.practiceId, practiceId)))
    .limit(1)
  if (!claim) return { blockedReason: "Claim not found." }

  let approvalCount: number
  let appointmentCount: number
  if (executor === db) {
    approvalCount = await countActiveFundingApprovalsForClaim(claimId, practiceId)
    appointmentCount = await countActiveAppointmentsLinkedToClaim(claimId, practiceId)
  } else {
    const [approvalRow] = await executor
      .select({ total: count() })
      .from(fundingApprovals)
      .where(
        and(
          eq(fundingApprovals.claimId, claimId),
          eq(fundingApprovals.practiceId, practiceId),
          eq(fundingApprovals.isActive, true)
        )
      )
    approvalCount = Number(approvalRow?.total ?? 0)
    const [appointmentRow] = await executor
      .select({ total: count() })
      .from(appointments)
      .innerJoin(
        fundingApprovals,
        eq(appointments.fundingApprovalId, fundingApprovals.fundingApprovalId)
      )
      .where(
        and(
          eq(fundingApprovals.claimId, claimId),
          eq(fundingApprovals.practiceId, practiceId),
          eq(fundingApprovals.isActive, true),
          eq(appointments.practiceId, practiceId),
          sql`${appointments.status} != 'cancelled'`
        )
      )
    appointmentCount = Number(appointmentRow?.total ?? 0)
  }

  if (approvalCount > 0) {
    return {
      blockedReason: `Cannot delete: ${approvalCount} active funding approvals use this claim.`,
    }
  }
  if (appointmentCount > 0) {
    return {
      blockedReason: `Cannot delete: ${appointmentCount} active appointments are linked to funding approvals using this claim.`,
    }
  }

  return {}
}

export async function deleteClaimRecord(
  input: {
    claimId: string
    practiceId: string
    userId: string
    clientId: string
  },
  executor: ClaimDeleteExecutor = db
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const status = await claimDeleteStatus(input.claimId, input.practiceId, executor)
  if (status.blockedReason) return { blockedReason: status.blockedReason }

  if (executor === db) {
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

  const [existing] = await executor
    .select({ claimId: claims.claimId })
    .from(claims)
    .where(and(eq(claims.claimId, input.claimId), eq(claims.practiceId, input.practiceId)))
    .limit(1)
  if (!existing) return { error: "Unable to delete claim." }

  await executor
    .update(claims)
    .set({ isActive: false, updatedAt: new Date() })
    .where(and(eq(claims.claimId, input.claimId), eq(claims.practiceId, input.practiceId)))

  await executor.insert(auditEvents).values({
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: input.clientId,
    eventType: "claim.deleted",
    entityType: "claim",
    entityId: input.claimId,
  })
  return { success: true }
}
