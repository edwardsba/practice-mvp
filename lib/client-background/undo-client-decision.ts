/**
 * One server Undo for a client decision. The page sends only the field key.
 * What to restore is read from the stored decision and the database.
 */

import { and, eq } from "drizzle-orm"

import {
  auditEvents,
  claims,
  clientBackgroundInterviews,
  clientBackgrounds,
  clientMedicalContacts,
} from "@/db/schema"
import {
  clearClientDecision,
  sanitizeInterviewAnswers,
  type InterviewClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  planClientDecisionUndo,
  type ClientDecisionUndoSnapshot,
} from "@/lib/client-background/client-decision-undo"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import { claimDeleteStatus, deleteClaimRecord } from "@/lib/funding/claim-delete"
import { deleteMedicalContact, medicalContactRemovalBlock } from "@/lib/medical-contacts/mutations"
import { MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE } from "@/lib/medical-contacts/rules"
import { db } from "@/lib/db"

const UNDO_FAILED = "Could not undo this choice."

type UndoTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function undoClientDecision(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
}): Promise<{ error?: string; answers?: ReturnType<typeof sanitizeInterviewAnswers>; deletedIssueId?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const [interview] = await tx
        .select({
          clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
          answersJson: clientBackgroundInterviews.answersJson,
        })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .for("update")
        .limit(1)
      if (!interview) return { error: "There is no background interview in progress." }

      const answers = sanitizeInterviewAnswers(interview.answersJson)
      const decision = answers.clientDecisions[input.fieldKey] ?? null
      const snapshot = await loadUndoSnapshot(tx, {
        clientId: input.clientId,
        practiceId: input.practiceId,
        fieldKey: input.fieldKey,
        decision,
        answers,
      })
      const plan = planClientDecisionUndo(snapshot)
      if (plan.status === "nothing") {
        if (decision?.choice === "used" && input.fieldKey.startsWith("intake.") && !decision.restore) {
          return { error: UNDO_FAILED }
        }
        return { answers }
      }
      if (plan.status === "blocked") return { error: plan.message }

      let deletedIssueId: string | undefined
      if (plan.deleteHistoryIssueId) {
        const { deleteHistoryIssue } = await import("@/lib/client-background/mutations")
        const deleted = await deleteHistoryIssue({
          clientId: input.clientId,
          practiceId: input.practiceId,
          userId: input.userId,
          issueId: plan.deleteHistoryIssueId,
          executor: tx,
        })
        if (deleted.error) throw new Error(deleted.error)
        deletedIssueId = deleted.deletedIssueId
      }

      if (plan.deleteClaimId) {
        const deleted = await deleteClaimRecord(
          {
            claimId: plan.deleteClaimId,
            practiceId: input.practiceId,
            userId: input.userId,
            clientId: input.clientId,
          },
          tx as unknown as typeof db
        )
        if (deleted.blockedReason) throw new Error(deleted.blockedReason)
        if (deleted.error) throw new Error(deleted.error)
      }

      if (plan.restorePrescriber) {
        const [background] = await tx
          .select({
            clientBackgroundId: clientBackgrounds.clientBackgroundId,
            medicationJson: clientBackgrounds.medicationJson,
          })
          .from(clientBackgrounds)
          .where(
            and(
              eq(clientBackgrounds.clientId, input.clientId),
              eq(clientBackgrounds.practiceId, input.practiceId)
            )
          )
          .limit(1)
        const medicationJson = {
          takingMedication: plan.restorePrescriber.takingMedication,
          supervisingProfessionalId:
            plan.restorePrescriber.takingMedication === "yes"
              ? plan.restorePrescriber.supervisingProfessionalId
              : null,
        }
        if (background) {
          await tx
            .update(clientBackgrounds)
            .set({ medicationJson, updatedAt: new Date() })
            .where(eq(clientBackgrounds.clientBackgroundId, background.clientBackgroundId))
        }
        await tx.insert(auditEvents).values({
          practiceId: input.practiceId,
          clientId: input.clientId,
          userId: input.userId,
          eventType: "client_background.updated",
          entityType: "client_background",
          entityId: background?.clientBackgroundId ?? input.clientId,
        })
      }

      if (plan.restoreMainProfessionalId !== undefined) {
        await tx
          .update(clientMedicalContacts)
          .set({ isMain: false, updatedAt: new Date() })
          .where(
            and(
              eq(clientMedicalContacts.clientId, input.clientId),
              eq(clientMedicalContacts.practiceId, input.practiceId),
              eq(clientMedicalContacts.isMain, true)
            )
          )
        if (plan.restoreMainProfessionalId) {
          await tx
            .update(clientMedicalContacts)
            .set({ isMain: true, updatedAt: new Date() })
            .where(
              and(
                eq(clientMedicalContacts.clientId, input.clientId),
                eq(clientMedicalContacts.practiceId, input.practiceId),
                eq(clientMedicalContacts.professionalId, plan.restoreMainProfessionalId)
              )
            )
        }
        await tx.insert(auditEvents).values({
          practiceId: input.practiceId,
          clientId: input.clientId,
          userId: input.userId,
          eventType: "client_medical_contact.updated",
          entityType: "client_medical_contact",
          entityId: input.clientId,
        })
      }

      if (plan.restorePlanManager) {
        await tx
          .update(claims)
          .set({
            insuranceOrganisationId: plan.restorePlanManager.organisationId,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(claims.claimId, plan.restorePlanManager.claimId),
              eq(claims.practiceId, input.practiceId)
            )
          )
        await tx.insert(auditEvents).values({
          practiceId: input.practiceId,
          clientId: input.clientId,
          userId: input.userId,
          eventType: "claim.updated",
          entityType: "claim",
          entityId: plan.restorePlanManager.claimId,
        })
      }

      if (plan.removeMedicalContactId) {
        const removed = await deleteMedicalContact({
          clientId: input.clientId,
          practiceId: input.practiceId,
          userId: input.userId,
          medicalContactId: plan.removeMedicalContactId,
          executor: tx as unknown as typeof db,
        })
        if (removed.error) throw new Error(removed.error)
      }

      const next = clearClientDecision(answers, input.fieldKey)
      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: next, updatedAt: new Date() })
        .where(
          eq(
            clientBackgroundInterviews.clientBackgroundInterviewId,
            interview.clientBackgroundInterviewId
          )
        )
      await tx.insert(auditEvents).values({
        practiceId: input.practiceId,
        clientId: input.clientId,
        userId: input.userId,
        eventType: plan.audit,
        entityType: "client_background_interview",
        entityId: interview.clientBackgroundInterviewId,
        actorMetadataJson: undoAuditIds(plan),
      })

      const [saved] = await tx
        .select({ answersJson: clientBackgroundInterviews.answersJson })
        .from(clientBackgroundInterviews)
        .where(
          eq(
            clientBackgroundInterviews.clientBackgroundInterviewId,
            interview.clientBackgroundInterviewId
          )
        )
        .limit(1)
      return {
        answers: sanitizeInterviewAnswers(saved?.answersJson),
        deletedIssueId,
      }
    })
  } catch (error) {
    if (error instanceof Error && error.message && error.message !== UNDO_FAILED) {
      if (
        error.message.startsWith("Cannot delete:") ||
        error.message.startsWith("Supervises") ||
        error.message === "Medical contact not found." ||
        error.message === "That issue was not found." ||
        error.message === "Could not remove this issue." ||
        error.message === "Client was not found." ||
        error.message === "Unable to delete claim."
      ) {
        return { error: error.message }
      }
    }
    return { error: UNDO_FAILED }
  }
}

/** Ids only. A history field key can include the condition. */
function undoAuditIds(plan: Extract<ReturnType<typeof planClientDecisionUndo>, { status: "undo" }>) {
  const ids: Record<string, string> = {}
  if (plan.deleteClaimId) ids.claimId = plan.deleteClaimId
  if (plan.removeMedicalContactId) ids.medicalContactId = plan.removeMedicalContactId
  if (plan.deleteHistoryIssueId) ids.issueId = plan.deleteHistoryIssueId
  if (plan.restorePlanManager) ids.claimId = plan.restorePlanManager.claimId
  return ids
}

async function loadUndoSnapshot(
  tx: UndoTx,
  input: {
    clientId: string
    practiceId: string
    fieldKey: string
    decision: InterviewClientDecision | null
    answers: ReturnType<typeof sanitizeInterviewAnswers>
  }
): Promise<ClientDecisionUndoSnapshot> {
  const contacts = await tx
    .select({
      medicalContactId: clientMedicalContacts.medicalContactId,
      professionalId: clientMedicalContacts.professionalId,
      isMain: clientMedicalContacts.isMain,
      notes: clientMedicalContacts.notes,
    })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, input.clientId),
        eq(clientMedicalContacts.practiceId, input.practiceId)
      )
    )
  const [background] = await tx
    .select({ medicationJson: clientBackgrounds.medicationJson })
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, input.clientId),
        eq(clientBackgrounds.practiceId, input.practiceId)
      )
    )
    .limit(1)
  const medication = sanitizeMedicationSupervision(
    background?.medicationJson,
    contacts.map((row) => row.professionalId)
  )
  const claimRows = await tx
    .select({
      claimId: claims.claimId,
      active: claims.isActive,
      claimTypeId: claims.claimTypeId,
      insuranceOrganisationId: claims.insuranceOrganisationId,
      insuranceReferenceNumber: claims.insuranceReferenceNumber,
      startDate: claims.startDate,
      endDate: claims.endDate,
      planManagement: claims.planManagement,
    })
    .from(claims)
    .where(and(eq(claims.clientId, input.clientId), eq(claims.practiceId, input.practiceId)))

  const restore = input.decision?.restore
  let claimDeleteBlock: string | null = null
  if (restore?.kind === "claim") {
    const status = await claimDeleteStatus(
      restore.createdClaimId,
      input.practiceId,
      tx as unknown as typeof db
    )
    claimDeleteBlock = status.blockedReason ?? null
  }
  let contactDeleteBlock: string | null = null
  if (restore && (restore.kind === "prescriber" || restore.kind === "gp" || restore.kind === "professional")) {
    const blocked = await medicalContactRemovalBlock({
      clientId: input.clientId,
      practiceId: input.practiceId,
      professionalId: restore.linkedProfessionalId,
      executor: tx as unknown as typeof db,
    })
    // The prescribing-doctor check is applied again after the restore plan.
    contactDeleteBlock =
      blocked && blocked !== MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE
        ? blocked
        : null
  }

  return {
    fieldKey: input.fieldKey,
    decision: input.decision,
    supervisingProfessionalId: medication.supervisingProfessionalId,
    takingMedication: medication.takingMedication,
    clientProfessionalIds: contacts.map((row) => row.professionalId),
    mainProfessionalId: contacts.find((row) => row.isMain)?.professionalId ?? null,
    contacts,
    otherDecisions: Object.entries(input.answers.clientDecisions).map(([fieldKey, row]) => ({
      fieldKey,
      recordId: row.recordId,
      restore: row.restore,
    })),
    claims: claimRows,
    claimDeleteBlock,
    contactDeleteBlock,
    historyIssueId: input.decision?.recordId ?? null,
  }
}
