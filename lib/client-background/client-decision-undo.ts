/**
 * What Undo should put back for one client decision. Pure — no database.
 * The server reads the stored decision and the current records, then applies this plan.
 */

import type {
  ClientDecisionRestore,
  InterviewClientDecision,
} from "@/lib/client-background/interview-answers"

export type ClientDecisionUndoSnapshot = {
  fieldKey: string
  decision: InterviewClientDecision | null
  /** Current prescribing doctor, or null. */
  supervisingProfessionalId: string | null
  takingMedication: "yes" | "no" | null
  /** Professional ids that are still this client's contacts. */
  clientProfessionalIds: readonly string[]
  mainProfessionalId: string | null
  contacts: readonly {
    medicalContactId: string
    professionalId: string
    isMain: boolean
    notes: string | null
  }[]
  /** Other decisions that still point at a medical contact or claim. */
  otherDecisions: readonly { fieldKey: string; recordId?: string; restore?: ClientDecisionRestore }[]
  claims: readonly {
    claimId: string
    active: boolean
    insuranceOrganisationId: string | null
  }[]
  /** Existing claim-delete message when something is attached. Null when the claim can be deleted. */
  claimDeleteBlock: string | null
  /** Existing medical-contact delete message when the contact is still in use. */
  contactDeleteBlock: string | null
  historyIssueId: string | null
}

export type ClientDecisionUndoPlan =
  | { status: "nothing" }
  | { status: "blocked"; message: string }
  | {
      status: "undo"
      clearDecision: true
      audit: "intake_item.unlinked" | "intake_item.dismiss_undone" | "history"
      restorePrescriber: null | {
        supervisingProfessionalId: string | null
        takingMedication: "yes" | "no" | null
      }
      restoreMainProfessionalId: string | null | undefined
      removeMedicalContactId: string | null
      deleteClaimId: string | null
      restorePlanManager: null | { claimId: string; organisationId: string | null }
      deleteHistoryIssueId: string | null
    }

function contactUsedByAnotherDecision(
  snapshot: ClientDecisionUndoSnapshot,
  medicalContactId: string
): boolean {
  return snapshot.otherDecisions.some(
    (row) => row.fieldKey !== snapshot.fieldKey && row.recordId === medicalContactId
  )
}

function contactCreatedByALink(
  snapshot: ClientDecisionUndoSnapshot,
  restore: Extract<ClientDecisionRestore, { kind: "gp" | "professional" | "prescriber" }>
): boolean {
  if (restore.kind === "prescriber") return restore.createdContact
  if (restore.createdContact || restore.contactCreatedByLink) return true
  return snapshot.otherDecisions.some((row) => {
    const other = row.restore
    if (!other) return false
    if (other.kind === "prescriber") {
      return other.createdContact && other.medicalContactId === restore.medicalContactId
    }
    if (other.kind === "gp" || other.kind === "professional") {
      return (
        (other.createdContact || other.contactCreatedByLink) &&
        other.medicalContactId === restore.medicalContactId
      )
    }
    return false
  })
}

function mayRemoveContact(
  snapshot: ClientDecisionUndoSnapshot,
  restore: Extract<ClientDecisionRestore, { kind: "gp" | "professional" | "prescriber" }>,
  mainAfterRestore: string | null
): boolean {
  if (!contactCreatedByALink(snapshot, restore)) return false
  if (contactUsedByAnotherDecision(snapshot, restore.medicalContactId)) return false
  if (snapshot.contactDeleteBlock) return false
  const contact = snapshot.contacts.find((row) => row.medicalContactId === restore.medicalContactId)
  if (!contact) return false
  if (contact.notes && contact.notes.trim()) return false
  if (mainAfterRestore === contact.professionalId) return false
  if (
    snapshot.supervisingProfessionalId === contact.professionalId &&
    snapshot.takingMedication === "yes"
  ) {
    return false
  }
  return true
}

/**
 * Decide what Undo restores. A later change is left alone. A link with nothing
 * stored to go back to cannot be undone. Tapping Undo twice does nothing the second time.
 */
export function planClientDecisionUndo(snapshot: ClientDecisionUndoSnapshot): ClientDecisionUndoPlan {
  const decision = snapshot.decision
  if (!decision) return { status: "nothing" }

  if (decision.choice === "kept") {
    return {
      status: "undo",
      clearDecision: true,
      audit: snapshot.fieldKey.startsWith("intake.")
        ? "intake_item.dismiss_undone"
        : "history",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: null,
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }
  }

  const restore = decision.restore
  if (!restore) {
    if (snapshot.fieldKey.startsWith("history.entry.")) {
      return {
        status: "undo",
        clearDecision: true,
        audit: "history",
        restorePrescriber: null,
        restoreMainProfessionalId: undefined,
        removeMedicalContactId: null,
        deleteClaimId: null,
        restorePlanManager: null,
        deleteHistoryIssueId: decision.recordId ?? snapshot.historyIssueId,
      }
    }
    return { status: "nothing" }
  }

  if (restore.kind === "claim") {
    if (snapshot.claimDeleteBlock) {
      return { status: "blocked", message: snapshot.claimDeleteBlock }
    }
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: restore.createdClaimId,
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }
  }

  if (restore.kind === "plan_manager") {
    const claim = snapshot.claims.find((row) => row.claimId === restore.claimId)
    const stillLinked = claim?.insuranceOrganisationId === restore.linkedOrganisationId
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: null,
      restorePlanManager: stillLinked
        ? { claimId: restore.claimId, organisationId: restore.previousPlanManagerId }
        : null,
      deleteHistoryIssueId: null,
    }
  }

  if (restore.kind === "history_entry") {
    return {
      status: "undo",
      clearDecision: true,
      audit: "history",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: null,
      restorePlanManager: null,
      deleteHistoryIssueId: restore.createdIssueId,
    }
  }

  if (restore.kind === "prescriber") {
    const stillLinked = snapshot.supervisingProfessionalId === restore.linkedProfessionalId
    const previousStillHere =
      restore.previousProfessionalId != null &&
      snapshot.clientProfessionalIds.includes(restore.previousProfessionalId)
    const restorePrescriber = stillLinked
      ? {
          supervisingProfessionalId: previousStillHere ? restore.previousProfessionalId : null,
          takingMedication:
            snapshot.takingMedication === "yes" ? restore.previousTakingMedication : snapshot.takingMedication,
        }
      : null
    const supervisingAfter = restorePrescriber
      ? restorePrescriber.supervisingProfessionalId
      : snapshot.supervisingProfessionalId
    const takingAfter = restorePrescriber ? restorePrescriber.takingMedication : snapshot.takingMedication
    const remove =
      mayRemoveContact(
        {
          ...snapshot,
          supervisingProfessionalId: supervisingAfter,
          takingMedication: takingAfter,
        },
        restore,
        snapshot.mainProfessionalId
      )
        ? restore.medicalContactId
        : null
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: remove,
      deleteClaimId: null,
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }
  }

  if (restore.kind === "gp") {
    const stillMain = snapshot.mainProfessionalId === restore.linkedProfessionalId
    const previousStillHere =
      restore.previousMainProfessionalId != null &&
      snapshot.clientProfessionalIds.includes(restore.previousMainProfessionalId)
    const mainAfter = stillMain
      ? previousStillHere
        ? restore.previousMainProfessionalId
        : null
      : snapshot.mainProfessionalId
    const remove = mayRemoveContact(snapshot, restore, mainAfter) ? restore.medicalContactId : null
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: stillMain ? mainAfter : undefined,
      removeMedicalContactId: remove,
      deleteClaimId: null,
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }
  }

  const remove = mayRemoveContact(snapshot, restore, snapshot.mainProfessionalId)
    ? restore.medicalContactId
    : null
  return {
    status: "undo",
    clearDecision: true,
    audit: "intake_item.unlinked",
    restorePrescriber: null,
    restoreMainProfessionalId: undefined,
    removeMedicalContactId: remove,
    deleteClaimId: null,
    restorePlanManager: null,
    deleteHistoryIssueId: null,
  }
}

/** Whether a decided intake line can offer Undo. */
export function intakeDecisionCanUndo(decision: InterviewClientDecision | undefined): boolean {
  if (!decision) return false
  if (decision.choice === "kept") return true
  return decision.restore != null
}
