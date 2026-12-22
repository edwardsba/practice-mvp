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
    claimTypeId: string
    insuranceOrganisationId: string | null
    insuranceReferenceNumber: string | null
    startDate: string | null
    endDate: string | null
    planManagement: string | null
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
type UndoPlanner = (
  snapshot: ClientDecisionUndoSnapshot,
  decision: InterviewClientDecision
) => ClientDecisionUndoPlan

export type UndoableStart = "recorded" | "empty" | "same"

export type MemoryClaim = {
  claimId: string
  active: boolean
  claimTypeId: string
  insuranceOrganisationId: string | null
  insuranceReferenceNumber: string | null
  startDate: string | null
  endDate: string | null
  planManagement: string | null
}

export type MemoryContact = {
  medicalContactId: string
  professionalId: string
  isMain: boolean
  notes: string | null
}

/** A plain client record the round-trip test can Link and Undo without a database. */
export type MemoryClientRecord = {
  takingMedication: "yes" | "no" | null
  supervisingProfessionalId: string | null
  contacts: MemoryContact[]
  claims: MemoryClaim[]
  issues: { issueId: string; title: string }[]
  decisions: Record<string, InterviewClientDecision>
}

export type UndoableLineKind = {
  stores: string
  changes: string
  putsBack: string
  fieldKey: string
  plan: UndoPlanner
  start: (point: UndoableStart) => MemoryClientRecord
  link: (record: MemoryClientRecord) => MemoryClientRecord
  laterChange: (record: MemoryClientRecord) => MemoryClientRecord
  undo: (record: MemoryClientRecord) => MemoryClientRecord
}

export function planClientDecisionUndo(snapshot: ClientDecisionUndoSnapshot): ClientDecisionUndoPlan {
  const decision = snapshot.decision
  if (!decision) return { status: "nothing" }

  if (decision.choice === "kept") {
    return undoableLineKinds.kept.plan(snapshot, decision)
  }

  const restore = decision.restore
  if (!restore) {
    if (snapshot.fieldKey.startsWith("history.entry.")) {
      return undoableLineKinds.history_entry.plan(snapshot, decision)
    }
    return { status: "nothing" }
  }

  return undoableLineKinds[restore.kind].plan(snapshot, decision)
}

const undoablePlanners: Record<"kept" | ClientDecisionRestore["kind"], UndoPlanner> = {
  kept: (snapshot) => ({
    status: "undo",
    clearDecision: true,
    audit: snapshot.fieldKey.startsWith("intake.")
      ? "intake_item.dismiss_undone"
      : "intake_item.dismiss_undone",
    restorePrescriber: null,
    restoreMainProfessionalId: undefined,
    removeMedicalContactId: null,
    deleteClaimId: null,
    restorePlanManager: null,
    deleteHistoryIssueId: null,
  }),
  claim: (snapshot, decision) => {
    const restore = decision.restore
    if (!restore || restore.kind !== "claim") return { status: "nothing" }
    if (snapshot.claimDeleteBlock) {
      return { status: "blocked", message: snapshot.claimDeleteBlock }
    }
    const claim = snapshot.claims.find((row) => row.claimId === restore.createdClaimId)
    const unchanged =
      claim != null &&
      claim.active &&
      claim.claimTypeId === restore.written.claimTypeId &&
      claim.insuranceOrganisationId === restore.written.insuranceOrganisationId &&
      claim.insuranceReferenceNumber === restore.written.insuranceReferenceNumber &&
      claim.startDate === restore.written.startDate &&
      claim.endDate === restore.written.endDate &&
      claim.planManagement === restore.written.planManagement
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: unchanged ? restore.createdClaimId : null,
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }
  },
  plan_manager: (snapshot, decision) => {
    const restore = decision.restore
    if (!restore || restore.kind !== "plan_manager") return { status: "nothing" }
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
  },
  history_entry: (snapshot, decision) => {
    const restore = decision.restore
    const issueId =
      restore && restore.kind === "history_entry"
        ? restore.createdIssueId
        : decision.recordId ?? snapshot.historyIssueId
    return {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: null,
      restorePlanManager: null,
      deleteHistoryIssueId: issueId,
    }
  },
  prescriber: (snapshot, decision) => {
    const restore = decision.restore
    if (!restore || restore.kind !== "prescriber") return { status: "nothing" }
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
  },
  gp: (snapshot, decision) => {
    const restore = decision.restore
    if (!restore || restore.kind !== "gp") return { status: "nothing" }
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
  },
  professional: (snapshot, decision) => {
    const restore = decision.restore
    if (!restore || restore.kind !== "professional") return { status: "nothing" }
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
  },
}

const AT = "2026-12-23T00:00:00.000Z"

function cloneRecord(record: MemoryClientRecord): MemoryClientRecord {
  return {
    takingMedication: record.takingMedication,
    supervisingProfessionalId: record.supervisingProfessionalId,
    contacts: record.contacts.map((row) => ({ ...row })),
    claims: record.claims.map((row) => ({ ...row })),
    issues: record.issues.map((row) => ({ ...row })),
    decisions: { ...record.decisions },
  }
}

function emptyRecord(): MemoryClientRecord {
  return {
    takingMedication: null,
    supervisingProfessionalId: null,
    contacts: [],
    claims: [],
    issues: [],
    decisions: {},
  }
}

function snapshotFrom(record: MemoryClientRecord, fieldKey: string): ClientDecisionUndoSnapshot {
  const decision = record.decisions[fieldKey] ?? null
  return {
    fieldKey,
    decision,
    supervisingProfessionalId: record.supervisingProfessionalId,
    takingMedication: record.takingMedication,
    clientProfessionalIds: record.contacts.map((row) => row.professionalId),
    mainProfessionalId: record.contacts.find((row) => row.isMain)?.professionalId ?? null,
    contacts: record.contacts,
    otherDecisions: Object.entries(record.decisions).map(([key, row]) => ({
      fieldKey: key,
      recordId: row.recordId,
      restore: row.restore,
    })),
    claims: record.claims,
    claimDeleteBlock: null,
    contactDeleteBlock: null,
    historyIssueId: decision?.recordId ?? null,
  }
}

export function applyUndoPlan(
  record: MemoryClientRecord,
  fieldKey: string,
  plan: ClientDecisionUndoPlan
): MemoryClientRecord {
  const next = cloneRecord(record)
  if (plan.status !== "undo") return next
  if (plan.restorePrescriber) {
    next.takingMedication = plan.restorePrescriber.takingMedication
    next.supervisingProfessionalId =
      plan.restorePrescriber.takingMedication === "yes"
        ? plan.restorePrescriber.supervisingProfessionalId
        : null
  }
  if (plan.restoreMainProfessionalId !== undefined) {
    next.contacts = next.contacts.map((row) => ({
      ...row,
      isMain: plan.restoreMainProfessionalId != null && row.professionalId === plan.restoreMainProfessionalId,
    }))
  }
  if (plan.restorePlanManager) {
    next.claims = next.claims.map((row) =>
      row.claimId === plan.restorePlanManager?.claimId
        ? { ...row, insuranceOrganisationId: plan.restorePlanManager.organisationId }
        : row
    )
  }
  if (plan.deleteClaimId) {
    next.claims = next.claims.map((row) =>
      row.claimId === plan.deleteClaimId ? { ...row, active: false } : row
    )
  }
  if (plan.removeMedicalContactId) {
    next.contacts = next.contacts.filter((row) => row.medicalContactId !== plan.removeMedicalContactId)
  }
  if (plan.deleteHistoryIssueId) {
    next.issues = next.issues.filter((row) => row.issueId !== plan.deleteHistoryIssueId)
  }
  if (plan.clearDecision) {
    const decisions = { ...next.decisions }
    delete decisions[fieldKey]
    next.decisions = decisions
  }
  return next
}

function undoFromPlan(fieldKey: string) {
  return (record: MemoryClientRecord) =>
    applyUndoPlan(record, fieldKey, planClientDecisionUndo(snapshotFrom(record, fieldKey)))
}

function ensureContact(
  record: MemoryClientRecord,
  professionalId: string,
  medicalContactId: string,
  isMain: boolean
): { record: MemoryClientRecord; created: boolean; medicalContactId: string; previousMain: string | null } {
  const next = cloneRecord(record)
  const previousMain = next.contacts.find((row) => row.isMain)?.professionalId ?? null
  const existing = next.contacts.find((row) => row.professionalId === professionalId)
  if (existing) {
    if (isMain) {
      next.contacts = next.contacts.map((row) => ({
        ...row,
        isMain: row.professionalId === professionalId,
      }))
    }
    return {
      record: next,
      created: false,
      medicalContactId: existing.medicalContactId,
      previousMain,
    }
  }
  if (isMain) {
    next.contacts = next.contacts.map((row) => ({ ...row, isMain: false }))
  }
  next.contacts.push({ medicalContactId, professionalId, isMain, notes: null })
  return { record: next, created: true, medicalContactId, previousMain }
}

function contactStart(
  point: UndoableStart,
  existing: MemoryContact | null,
  extra: Partial<MemoryClientRecord> = {}
): MemoryClientRecord {
  const record = emptyRecord()
  if (point === "recorded" && existing) record.contacts = [{ ...existing }]
  if (point === "same" && existing) record.contacts = [{ ...existing, isMain: false }]
  Object.assign(record, extra)
  if (extra.contacts) record.contacts = extra.contacts.map((row) => ({ ...row }))
  return record
}

/**
 * Every kind of line that can be undone, side by side: what it stores, how Link
 * (or ✓) changes the record, and how Undo puts it back. A missing kind is a type error.
 */
export const undoableLineKinds: Record<"kept" | ClientDecisionRestore["kind"], UndoableLineKind> = {
  kept: {
    stores: "choice and time",
    changes: "Cross records the choice and leaves the client record as it was.",
    putsBack: "Clears the decision.",
    fieldKey: "intake.instance.gp",
    plan: undoablePlanners.kept,
    start: (point) => {
      const record = emptyRecord()
      if (point === "recorded") {
        record.contacts = [{ medicalContactId: "mc-gp", professionalId: "gp-old", isMain: true, notes: null }]
      }
      if (point === "same") {
        record.contacts = [{ medicalContactId: "mc-gp", professionalId: "gp-new", isMain: true, notes: null }]
      }
      return record
    },
    link: (record) => {
      const next = cloneRecord(record)
      next.decisions[undoableLineKinds.kept.fieldKey] = { choice: "kept", at: AT }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.contacts.push({
        medicalContactId: "mc-later",
        professionalId: "later-person",
        isMain: false,
        notes: "added after",
      })
      return next
    },
    undo: undoFromPlan("intake.instance.gp"),
  },
  prescriber: {
    stores: "previous doctor, previous takingMedication, whether Link created the contact, linked ids",
    changes: "Link sets the prescribing doctor and adds the contact if it was missing.",
    putsBack: "Puts the previous doctor back if it is still the linked doctor, and removes the contact only if Link created it and nothing else uses it.",
    fieldKey: "intake.instance.prescriber.0",
    plan: undoablePlanners.prescriber,
    start: (point) => {
      const record = emptyRecord()
      if (point === "recorded") {
        record.takingMedication = "yes"
        record.supervisingProfessionalId = "doc-old"
        record.contacts = [{ medicalContactId: "mc-old", professionalId: "doc-old", isMain: false, notes: null }]
      }
      if (point === "same") {
        record.takingMedication = "yes"
        record.supervisingProfessionalId = "doc-old"
        record.contacts = [
          { medicalContactId: "mc-old", professionalId: "doc-old", isMain: false, notes: null },
          { medicalContactId: "mc-new", professionalId: "doc-new", isMain: false, notes: null },
        ]
      }
      return record
    },
    link: (record) => {
      const linked = ensureContact(record, "doc-new", "mc-new", false)
      const next = linked.record
      next.decisions["intake.instance.prescriber.0"] = {
        choice: "used",
        at: AT,
        recordId: linked.medicalContactId,
        restore: {
          kind: "prescriber",
          previousProfessionalId: record.supervisingProfessionalId,
          previousTakingMedication: record.takingMedication,
          createdContact: linked.created,
          linkedProfessionalId: "doc-new",
          medicalContactId: linked.medicalContactId,
        },
      }
      next.takingMedication = record.takingMedication ?? "yes"
      next.supervisingProfessionalId = "doc-new"
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.supervisingProfessionalId = "doc-later"
      next.contacts.push({
        medicalContactId: "mc-later",
        professionalId: "doc-later",
        isMain: false,
        notes: null,
      })
      return next
    },
    undo: undoFromPlan("intake.instance.prescriber.0"),
  },
  gp: {
    stores: "previous Main, whether Link created the contact, linked ids",
    changes: "Link sets the contact as Main and adds it if it was missing.",
    putsBack: "Puts the previous Main back if this contact is still Main, and removes the contact only if Link created it and nothing else uses it.",
    fieldKey: "intake.instance.gp",
    plan: undoablePlanners.gp,
    start: (point) =>
      contactStart(
        point,
        point === "same"
          ? { medicalContactId: "mc-gp-new", professionalId: "gp-new", isMain: false, notes: null }
          : { medicalContactId: "mc-gp-old", professionalId: "gp-old", isMain: true, notes: null }
      ),
    link: (record) => {
      const linked = ensureContact(record, "gp-new", "mc-gp-new", true)
      const next = linked.record
      next.decisions["intake.instance.gp"] = {
        choice: "used",
        at: AT,
        recordId: linked.medicalContactId,
        restore: {
          kind: "gp",
          previousMainProfessionalId: linked.previousMain,
          createdContact: linked.created,
          contactCreatedByLink: linked.created,
          linkedProfessionalId: "gp-new",
          medicalContactId: linked.medicalContactId,
        },
      }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.contacts = next.contacts.map((row) => ({ ...row, isMain: row.professionalId === "gp-later" }))
      if (!next.contacts.some((row) => row.professionalId === "gp-later")) {
        next.contacts.push({
          medicalContactId: "mc-gp-later",
          professionalId: "gp-later",
          isMain: true,
          notes: null,
        })
      }
      return next
    },
    undo: undoFromPlan("intake.instance.gp"),
  },
  professional: {
    stores: "whether Link created the contact, linked ids",
    changes: "Link adds the contact if it was missing.",
    putsBack: "Removes the contact only if Link created it and nothing else uses it.",
    fieldKey: "intake.instance.professional.0",
    plan: undoablePlanners.professional,
    start: (point) =>
      contactStart(
        point,
        point === "same"
          ? { medicalContactId: "mc-pro", professionalId: "pro-new", isMain: false, notes: null }
          : { medicalContactId: "mc-pro-old", professionalId: "pro-old", isMain: false, notes: null }
      ),
    link: (record) => {
      const linked = ensureContact(record, "pro-new", "mc-pro", false)
      const next = linked.record
      next.decisions["intake.instance.professional.0"] = {
        choice: "used",
        at: AT,
        recordId: linked.medicalContactId,
        restore: {
          kind: "professional",
          createdContact: linked.created,
          contactCreatedByLink: linked.created,
          linkedProfessionalId: "pro-new",
          medicalContactId: linked.medicalContactId,
        },
      }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.contacts = next.contacts.map((row) =>
        row.professionalId === "pro-new" ? { ...row, notes: "added after" } : row
      )
      return next
    },
    undo: undoFromPlan("intake.instance.professional.0"),
  },
  claim: {
    stores: "created claim id and the values Link wrote",
    changes: "Link creates the claim.",
    putsBack: "Deletes the claim only if it still matches what Link wrote. A claim changed since is kept.",
    fieldKey: "intake.instance.health_fund",
    plan: undoablePlanners.claim,
    start: (point) => {
      const record = emptyRecord()
      if (point === "recorded" || point === "same") {
        record.claims = [
          {
            claimId: "claim-existing",
            active: true,
            claimTypeId: "type-medicare",
            insuranceOrganisationId: null,
            insuranceReferenceNumber: null,
            startDate: null,
            endDate: null,
            planManagement: null,
          },
        ]
      }
      return record
    },
    link: (record) => {
      const next = cloneRecord(record)
      const written = {
        claimTypeId: "type-fund",
        insuranceOrganisationId: "org-fund",
        insuranceReferenceNumber: null,
        startDate: null,
        endDate: null,
        planManagement: null,
      }
      next.claims.push({ claimId: "claim-new", active: true, ...written })
      next.decisions["intake.instance.health_fund"] = {
        choice: "used",
        at: AT,
        recordId: "claim-new",
        restore: { kind: "claim", createdClaimId: "claim-new", written },
      }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.claims = next.claims.map((row) =>
        row.claimId === "claim-new"
          ? { ...row, insuranceReferenceNumber: "REF-9", startDate: "2026-01-01" }
          : row
      )
      return next
    },
    undo: undoFromPlan("intake.instance.health_fund"),
  },
  plan_manager: {
    stores: "claim id, previous plan manager, linked organisation",
    changes: "Link sets the plan manager on the NDIS claim.",
    putsBack: "Puts the previous plan manager back if the claim still has the linked organisation.",
    fieldKey: "intake.instance.plan_manager",
    plan: undoablePlanners.plan_manager,
    start: (point) => {
      const record = emptyRecord()
      record.claims = [
        {
          claimId: "claim-ndis",
          active: true,
          claimTypeId: "type-ndis",
          insuranceOrganisationId: point === "empty" ? null : point === "same" ? "org-new" : "org-old",
          insuranceReferenceNumber: null,
          startDate: null,
          endDate: null,
          planManagement: "plan_managed",
        },
      ]
      return record
    },
    link: (record) => {
      const next = cloneRecord(record)
      const claim = next.claims.find((row) => row.claimId === "claim-ndis")
      const previous = claim?.insuranceOrganisationId ?? null
      next.claims = next.claims.map((row) =>
        row.claimId === "claim-ndis" ? { ...row, insuranceOrganisationId: "org-new" } : row
      )
      next.decisions["intake.instance.plan_manager"] = {
        choice: "used",
        at: AT,
        recordId: "claim-ndis",
        restore: {
          kind: "plan_manager",
          claimId: "claim-ndis",
          previousPlanManagerId: previous,
          linkedOrganisationId: "org-new",
        },
      }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.claims = next.claims.map((row) =>
        row.claimId === "claim-ndis" ? { ...row, insuranceOrganisationId: "org-later" } : row
      )
      return next
    },
    undo: undoFromPlan("intake.instance.plan_manager"),
  },
  history_entry: {
    stores: "created issue id",
    changes: "Tick creates the issue.",
    putsBack: "Deletes the issue the tick created, then clears the decision.",
    fieldKey: "history.entry.illness_injury.0",
    plan: undoablePlanners.history_entry,
    start: (point) => {
      const record = emptyRecord()
      if (point === "recorded") record.issues = [{ issueId: "issue-old", title: "Earlier" }]
      if (point === "same") record.issues = [{ issueId: "issue-same", title: "Asthma" }]
      return record
    },
    link: (record) => {
      const next = cloneRecord(record)
      next.issues.push({ issueId: "issue-new", title: "Asthma" })
      next.decisions["history.entry.illness_injury.0"] = {
        choice: "used",
        at: AT,
        recordId: "issue-new",
        restore: { kind: "history_entry", createdIssueId: "issue-new" },
      }
      return next
    },
    laterChange: (record) => {
      const next = cloneRecord(record)
      next.contacts.push({
        medicalContactId: "mc-later",
        professionalId: "later-person",
        isMain: false,
        notes: "added after",
      })
      return next
    },
    undo: undoFromPlan("history.entry.illness_injury.0"),
  },
}

/** The living record, without soft-deleted claims or the decision itself. */
export function livingClientRecord(record: MemoryClientRecord) {
  return {
    takingMedication: record.takingMedication,
    supervisingProfessionalId: record.supervisingProfessionalId,
    contacts: record.contacts,
    claims: record.claims.filter((row) => row.active),
    issues: record.issues,
  }
}

/** Whether a decided intake line can offer Undo. */
export function intakeDecisionCanUndo(decision: InterviewClientDecision | undefined): boolean {
  if (!decision) return false
  if (decision.choice === "kept") return true
  return decision.restore != null
}
