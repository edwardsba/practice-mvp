/**
 * The only way to delete a record (DL.1).
 * whyBlocked and deleteRecord read the same rules. Both take an open transaction.
 * A check that fails blocks the delete. It never counts as not in use.
 */

import { and, count, eq, ne, sql } from "drizzle-orm"

import {
  appointmentTypes,
  appointments,
  auditEvents,
  claimTypes,
  claims,
  clientEmergencyContacts,
  clientEventRecords,
  clientMedicalContacts,
  clients,
  crisisPlans,
  emailTemplates,
  fundingApprovalReportLinks,
  fundingApprovalTypeReports,
  fundingApprovalTypes,
  fundingApprovals,
  practitionerAvailabilityBlocks,
  practitionerPracticeMemberships,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
  reportTypes,
  sessionNotes,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import { getAppointmentCascadeSummary, cascadeDeleteAppointment } from "@/lib/appointments/cascade-delete"
import { db } from "@/lib/db"
import { DELETE_RULES } from "@/lib/delete/delete-rules"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import {
  APPOINTMENT_ATTACHED_CONFIRM,
  CHECK_FAILED,
  CLIENT_REPORTS_CONFIRM,
} from "@/lib/delete/delete-wording"
import { PROTECTED_TEMPLATE_KEYS } from "@/lib/email/templates"
import { APPROVAL_STATUSES } from "@/lib/funding/format"
import { medicalContactRemovalBlock } from "@/lib/medical-contacts/mutations"
import { SESSION_NOTE_STATUSES } from "@/lib/session-notes/constants"
import { InternalError } from "@/lib/ui/user-message"
import type { DeleteRecordResult, WhyBlockedResult } from "@/lib/delete/delete-types"

export type { DeleteRecordResult, WhyBlockedResult }

export type DeleteTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type DeleteRecordInput = {
  kind: DeleteKind
  id: string
  practiceId: string
  userId: string
  acknowledgeExtra?: boolean
  deletionReason?: string
}

const ACTIVE_APPROVAL_STATUS = APPROVAL_STATUSES[0]
const DRAFT_NOTE = SESSION_NOTE_STATUSES[0]

type Loaded = {
  id: string
  clientId: string | null
  status?: string | null
  templateKey?: string | null
  professionalId?: string | null
  reportTypeName?: string | null
}

async function countOrThrow(run: () => Promise<number>): Promise<number> {
  const total = await run()
  if (!Number.isFinite(total)) throw new InternalError("Delete check failed.")
  return total
}

async function loadLocked(
  tx: DeleteTx,
  kind: DeleteKind,
  id: string,
  practiceId: string
): Promise<Loaded | null> {
  switch (kind) {
    case "client": {
      const [row] = await tx.select({ id: clients.clientId }).from(clients).where(and(eq(clients.clientId, id), eq(clients.practiceId, practiceId), eq(clients.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.id } : null
    }
    case "appointment": {
      const [row] = await tx.select({ id: appointments.appointmentId, clientId: appointments.clientId }).from(appointments).where(and(eq(appointments.appointmentId, id), eq(appointments.practiceId, practiceId))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
    case "session_note": {
      const [row] = await tx.select({ id: sessionNotes.sessionNoteId, clientId: sessionNotes.clientId, status: sessionNotes.status }).from(sessionNotes).where(and(eq(sessionNotes.sessionNoteId, id), eq(sessionNotes.practiceId, practiceId), eq(sessionNotes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId, status: row.status } : null
    }
    case "claim": {
      const [row] = await tx.select({ id: claims.claimId, clientId: claims.clientId }).from(claims).where(and(eq(claims.claimId, id), eq(claims.practiceId, practiceId), eq(claims.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
    case "claim_type": {
      const [row] = await tx.select({ id: claimTypes.claimTypeId }).from(claimTypes).where(and(eq(claimTypes.claimTypeId, id), eq(claimTypes.practiceId, practiceId), eq(claimTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "funding_approval_type": {
      const [row] = await tx.select({ id: fundingApprovalTypes.fundingApprovalTypeId }).from(fundingApprovalTypes).where(and(eq(fundingApprovalTypes.fundingApprovalTypeId, id), eq(fundingApprovalTypes.practiceId, practiceId), eq(fundingApprovalTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "appointment_type": {
      const [row] = await tx.select({ id: appointmentTypes.appointmentTypeId }).from(appointmentTypes).where(and(eq(appointmentTypes.appointmentTypeId, id), eq(appointmentTypes.practiceId, practiceId), eq(appointmentTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "report_type": {
      const [row] = await tx.select({ id: reportTypes.reportTypeId, name: reportTypes.name }).from(reportTypes).where(and(eq(reportTypes.reportTypeId, id), eq(reportTypes.practiceId, practiceId), eq(reportTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null, reportTypeName: row.name } : null
    }
    case "professional": {
      const [row] = await tx.select({ id: professionals.professionalId }).from(professionals).where(and(eq(professionals.professionalId, id), eq(professionals.practiceId, practiceId), eq(professionals.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "organisation": {
      const [row] = await tx.select({ id: professionalOrganisations.organisationId }).from(professionalOrganisations).where(and(eq(professionalOrganisations.organisationId, id), eq(professionalOrganisations.practiceId, practiceId), eq(professionalOrganisations.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "email_template": {
      const [row] = await tx.select({ id: emailTemplates.emailTemplateId, templateKey: emailTemplates.templateKey }).from(emailTemplates).where(and(eq(emailTemplates.emailTemplateId, id), eq(emailTemplates.practiceId, practiceId), eq(emailTemplates.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null, templateKey: row.templateKey } : null
    }
    case "membership": {
      const [row] = await tx.select({ id: practitionerPracticeMemberships.membershipId }).from(practitionerPracticeMemberships).where(and(eq(practitionerPracticeMemberships.membershipId, id), eq(practitionerPracticeMemberships.practiceId, practiceId), eq(practitionerPracticeMemberships.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: null } : null
    }
    case "emergency_contact": {
      const [row] = await tx.select({ id: clientEmergencyContacts.contactId, clientId: clientEmergencyContacts.clientId }).from(clientEmergencyContacts).where(and(eq(clientEmergencyContacts.contactId, id), eq(clientEmergencyContacts.practiceId, practiceId))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
    case "medical_contact": {
      const [row] = await tx.select({ id: clientMedicalContacts.medicalContactId, clientId: clientMedicalContacts.clientId, professionalId: clientMedicalContacts.professionalId }).from(clientMedicalContacts).where(and(eq(clientMedicalContacts.medicalContactId, id), eq(clientMedicalContacts.practiceId, practiceId))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId, professionalId: row.professionalId } : null
    }
    case "funding_approval": {
      const [row] = await tx.select({ id: fundingApprovals.fundingApprovalId, clientId: fundingApprovals.clientId }).from(fundingApprovals).where(and(eq(fundingApprovals.fundingApprovalId, id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
    case "report": {
      const [row] = await tx.select({ id: simpleReports.simpleReportId, clientId: simpleReports.clientId, status: simpleReports.reportStatus }).from(simpleReports).where(and(eq(simpleReports.simpleReportId, id), eq(simpleReports.practiceId, practiceId), ne(simpleReports.reportStatus, "deleted"))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId, status: row.status } : null
    }
    case "treatment_plan": {
      const [row] = await tx.select({ id: treatmentPlans.treatmentPlanId, clientId: treatmentPlans.clientId }).from(treatmentPlans).where(and(eq(treatmentPlans.treatmentPlanId, id), eq(treatmentPlans.practiceId, practiceId), eq(treatmentPlans.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
    case "crisis_plan": {
      const [row] = await tx.select({ id: crisisPlans.crisisPlanId, clientId: crisisPlans.clientId }).from(crisisPlans).where(and(eq(crisisPlans.crisisPlanId, id), eq(crisisPlans.practiceId, practiceId), eq(crisisPlans.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, clientId: row.clientId } : null
    }
  }
}

function notFoundWording(kind: DeleteKind): string {
  const names: Record<DeleteKind, string> = {
    client: "Client not found.",
    appointment: "Appointment not found.",
    session_note: "Session note not found.",
    claim: "Claim not found.",
    claim_type: "Claim type not found.",
    funding_approval_type: "Funding approval type not found.",
    appointment_type: "Appointment type not found.",
    report_type: "Report type not found.",
    professional: "Professional not found.",
    organisation: "Organisation not found.",
    email_template: "Email template not found.",
    membership: "Membership not found.",
    emergency_contact: "Emergency contact not found.",
    medical_contact: "Medical contact not found.",
    funding_approval: "Funding approval not found.",
    report: "Report not found.",
    treatment_plan: "Treatment plan not found.",
    crisis_plan: "Crisis plan not found.",
  }
  return names[kind]
}

async function runChecks(
  tx: DeleteTx,
  kind: DeleteKind,
  loaded: Loaded,
  practiceId: string
): Promise<WhyBlockedResult> {
  const rule = DELETE_RULES[kind]
  if (rule.finished && loaded.status === "finalised") {
    return { blockedReason: rule.finished.wording, clientId: loaded.clientId }
  }

  if (kind === "client") {
    const appointmentCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(appointments).where(and(eq(appointments.clientId, loaded.id), eq(appointments.practiceId, practiceId), sql`${appointments.status} != 'cancelled'`))
      return Number(row?.total ?? 0)
    })
    if (appointmentCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[0]!.wording(appointmentCount) : CHECK_FAILED, clientId: loaded.clientId }

    const sessionNoteCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(sessionNotes).where(and(eq(sessionNotes.clientId, loaded.id), eq(sessionNotes.practiceId, practiceId), eq(sessionNotes.status, DRAFT_NOTE), eq(sessionNotes.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (sessionNoteCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[1]!.wording(sessionNoteCount) : CHECK_FAILED, clientId: loaded.clientId }

    const approvalCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.clientId, loaded.id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS)))
      return Number(row?.total ?? 0)
    })
    if (approvalCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[2]!.wording(approvalCount) : CHECK_FAILED, clientId: loaded.clientId }

    const crisisPlanCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(crisisPlans).where(and(eq(crisisPlans.clientId, loaded.id), eq(crisisPlans.practiceId, practiceId), eq(crisisPlans.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (crisisPlanCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[3]!.wording(crisisPlanCount) : CHECK_FAILED, clientId: loaded.clientId }

    const treatmentPlanCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(treatmentPlans).where(and(eq(treatmentPlans.clientId, loaded.id), eq(treatmentPlans.practiceId, practiceId), eq(treatmentPlans.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (treatmentPlanCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[4]!.wording(treatmentPlanCount) : CHECK_FAILED, clientId: loaded.clientId }

    const claimCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(claims).where(and(eq(claims.clientId, loaded.id), eq(claims.practiceId, practiceId), eq(claims.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (claimCount > 0) return { blockedReason: rule.usedBy !== "nothing" ? rule.usedBy[5]!.wording(claimCount) : CHECK_FAILED, clientId: loaded.clientId }

    const reportCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(simpleReports).where(and(eq(simpleReports.clientId, loaded.id), eq(simpleReports.practiceId, practiceId), ne(simpleReports.reportStatus, "deleted")))
      return Number(row?.total ?? 0)
    })
    if (reportCount > 0) {
      return { extraConfirm: true, clientId: loaded.clientId }
    }
    return { clientId: loaded.clientId }
  }

  if (kind === "appointment") {
    const summary = await getAppointmentCascadeSummary(loaded.id, practiceId, tx)
    const hasAttached = summary.totalSessionNoteCount > 0 || summary.assessmentInstanceCount > 0
    if (!hasAttached) return { clientId: loaded.clientId }
    const parts: string[] = []
    if (summary.totalSessionNoteCount > 0) {
      const finalisedNote = summary.finalisedSessionNoteCount > 0 ? ` (${summary.finalisedSessionNoteCount} finalised)` : ""
      parts.push(`${summary.totalSessionNoteCount} session note${summary.totalSessionNoteCount === 1 ? "" : "s"}${finalisedNote}`)
    }
    if (summary.assessmentInstanceCount > 0) {
      parts.push(`${summary.assessmentInstanceCount} assessment${summary.assessmentInstanceCount === 1 ? "" : "s"}`)
    }
    return {
      extraConfirm: true,
      confirmationMessage: `This appointment has ${parts.join(" and ")} attached. Deleting it will permanently remove all of it as well. You must type the word "DELETE" below to confirm you understand this action cannot be undone.`,
      clientId: loaded.clientId,
    }
  }

  if (kind === "claim" && rule.usedBy !== "nothing") {
    const approvalCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.claimId, loaded.id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (approvalCount > 0) return { blockedReason: rule.usedBy[0]!.wording(approvalCount), clientId: loaded.clientId }
    const appointmentCount = await countOrThrow(async () => {
      const [row] = await tx
        .select({ total: count() })
        .from(appointments)
        .innerJoin(fundingApprovals, eq(appointments.fundingApprovalId, fundingApprovals.fundingApprovalId))
        .where(and(eq(fundingApprovals.claimId, loaded.id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true), eq(appointments.practiceId, practiceId), sql`${appointments.status} != 'cancelled'`))
      return Number(row?.total ?? 0)
    })
    if (appointmentCount > 0) return { blockedReason: rule.usedBy[1]!.wording(appointmentCount), clientId: loaded.clientId }
    return { clientId: loaded.clientId }
  }

  if (kind === "claim_type" && rule.usedBy !== "nothing") {
    const claimCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(claims).where(and(eq(claims.claimTypeId, loaded.id), eq(claims.practiceId, practiceId), eq(claims.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (claimCount > 0) return { blockedReason: rule.usedBy[0]!.wording(claimCount), clientId: null }
    return { clientId: null }
  }

  if (kind === "funding_approval_type" && rule.usedBy !== "nothing") {
    const approvalCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.fundingApprovalTypeId, loaded.id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS)))
      return Number(row?.total ?? 0)
    })
    if (approvalCount > 0) return { blockedReason: rule.usedBy[0]!.wording(approvalCount), clientId: null }
    return { clientId: null }
  }

  if (kind === "appointment_type" && rule.usedBy !== "nothing") {
    const appointmentCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(appointments).where(and(eq(appointments.appointmentTypeId, loaded.id), eq(appointments.practiceId, practiceId), sql`${appointments.status} != 'cancelled'`))
      return Number(row?.total ?? 0)
    })
    if (appointmentCount > 0) return { blockedReason: rule.usedBy[0]!.wording(appointmentCount), clientId: null }
    return { clientId: null }
  }

  if (kind === "report_type" && rule.usedBy !== "nothing") {
    const [usage] = await tx
      .select({ reportRequirementId: fundingApprovalTypeReports.reportRequirementId })
      .from(fundingApprovalTypeReports)
      .where(eq(fundingApprovalTypeReports.reportType, loaded.reportTypeName ?? ""))
      .limit(1)
    if (usage) return { blockedReason: rule.usedBy[0]!.wording(1), clientId: null }
    return { clientId: null }
  }

  if (kind === "professional" && rule.usedBy !== "nothing") {
    const approvalCount = await countOrThrow(async () => {
      const [row] = await tx
        .select({ total: count() })
        .from(fundingApprovals)
        .innerJoin(claims, eq(fundingApprovals.claimId, claims.claimId))
        .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
        .where(and(eq(fundingApprovals.referrerId, loaded.id), eq(fundingApprovals.practiceId, practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS), eq(claimTypes.code, "medicare")))
      return Number(row?.total ?? 0)
    })
    if (approvalCount > 0) return { blockedReason: rule.usedBy[0]!.wording(approvalCount), clientId: null }

    const contactClients = await tx
      .select({ clientId: clientMedicalContacts.clientId })
      .from(clientMedicalContacts)
      .where(and(eq(clientMedicalContacts.professionalId, loaded.id), eq(clientMedicalContacts.practiceId, practiceId)))
    const eventClients = await tx
      .select({ clientId: clientEventRecords.clientId })
      .from(clientEventRecords)
      .where(and(eq(clientEventRecords.prescriberProfessionalId, loaded.id), eq(clientEventRecords.practiceId, practiceId)))
    const linked = new Set([...contactClients, ...eventClients].map((row) => row.clientId))
    if (linked.size > 0) return { blockedReason: rule.usedBy[1]!.wording(linked.size), clientId: null }
    return { clientId: null }
  }

  if (kind === "organisation" && rule.usedBy !== "nothing") {
    const claimCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(claims).where(and(eq(claims.insuranceOrganisationId, loaded.id), eq(claims.practiceId, practiceId), eq(claims.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (claimCount > 0) return { blockedReason: rule.usedBy[0]!.wording(claimCount), clientId: null }
    const professionalCount = await countOrThrow(async () => {
      const [row] = await tx
        .select({ total: count() })
        .from(professionalOrganisationLinks)
        .innerJoin(professionals, eq(professionalOrganisationLinks.professionalId, professionals.professionalId))
        .where(and(eq(professionalOrganisationLinks.organisationId, loaded.id), eq(professionals.practiceId, practiceId), eq(professionals.isActive, true)))
      return Number(row?.total ?? 0)
    })
    if (professionalCount > 0) return { blockedReason: rule.usedBy[1]!.wording(professionalCount), clientId: null }
    return { clientId: null }
  }

  if (kind === "email_template" && rule.usedBy !== "nothing") {
    if (loaded.templateKey && PROTECTED_TEMPLATE_KEYS.includes(loaded.templateKey)) {
      return { blockedReason: rule.usedBy[0]!.wording(1), clientId: null }
    }
    return { clientId: null }
  }

  if (kind === "medical_contact") {
    if (!loaded.clientId || !loaded.professionalId) return { blockedReason: notFoundWording(kind), clientId: loaded.clientId }
    const blocked = await medicalContactRemovalBlock({
      clientId: loaded.clientId,
      practiceId,
      professionalId: loaded.professionalId,
      executor: tx as unknown as typeof db,
    })
    if (blocked) return { blockedReason: blocked, clientId: loaded.clientId }
    return { clientId: loaded.clientId }
  }

  if (kind === "funding_approval" && rule.usedBy !== "nothing") {
    const appointmentCount = await countOrThrow(async () => {
      const [row] = await tx.select({ total: count() }).from(appointments).where(and(eq(appointments.fundingApprovalId, loaded.id), eq(appointments.practiceId, practiceId), sql`${appointments.status} != 'cancelled'`))
      return Number(row?.total ?? 0)
    })
    if (appointmentCount > 0) return { blockedReason: rule.usedBy[0]!.wording(appointmentCount), clientId: loaded.clientId }
    return { clientId: loaded.clientId }
  }

  return { clientId: loaded.clientId }
}

async function removeRecord(
  tx: DeleteTx,
  kind: DeleteKind,
  loaded: Loaded,
  practiceId: string
): Promise<void> {
  const now = new Date()
  switch (kind) {
    case "client":
      await tx.update(clients).set({ isActive: false, updatedAt: now }).where(and(eq(clients.clientId, loaded.id), eq(clients.practiceId, practiceId)))
      return
    case "appointment":
      await cascadeDeleteAppointment(tx, loaded.id, practiceId)
      return
    case "session_note":
      await tx.update(sessionNotes).set({ isActive: false, updatedAt: now }).where(and(eq(sessionNotes.sessionNoteId, loaded.id), eq(sessionNotes.practiceId, practiceId)))
      return
    case "claim":
      await tx.update(claims).set({ isActive: false, updatedAt: now }).where(and(eq(claims.claimId, loaded.id), eq(claims.practiceId, practiceId)))
      return
    case "claim_type":
      await tx.update(claimTypes).set({ isActive: false, updatedAt: now }).where(and(eq(claimTypes.claimTypeId, loaded.id), eq(claimTypes.practiceId, practiceId)))
      return
    case "funding_approval_type":
      await tx.update(fundingApprovalTypes).set({ isActive: false, updatedAt: now }).where(and(eq(fundingApprovalTypes.fundingApprovalTypeId, loaded.id), eq(fundingApprovalTypes.practiceId, practiceId)))
      return
    case "appointment_type":
      await tx.update(appointmentTypes).set({ isActive: false, updatedAt: now }).where(and(eq(appointmentTypes.appointmentTypeId, loaded.id), eq(appointmentTypes.practiceId, practiceId)))
      return
    case "report_type":
      await tx.update(reportTypes).set({ isActive: false, updatedAt: now }).where(and(eq(reportTypes.reportTypeId, loaded.id), eq(reportTypes.practiceId, practiceId)))
      return
    case "professional":
      await tx.update(professionals).set({ isActive: false, updatedAt: now }).where(and(eq(professionals.professionalId, loaded.id), eq(professionals.practiceId, practiceId)))
      return
    case "organisation":
      await tx.update(professionalOrganisations).set({ isActive: false, updatedAt: now }).where(and(eq(professionalOrganisations.organisationId, loaded.id), eq(professionalOrganisations.practiceId, practiceId)))
      return
    case "email_template":
      await tx.update(emailTemplates).set({ isActive: false, updatedAt: now }).where(and(eq(emailTemplates.emailTemplateId, loaded.id), eq(emailTemplates.practiceId, practiceId)))
      return
    case "membership":
      await tx.update(practitionerPracticeMemberships).set({ isActive: false, updatedAt: now }).where(eq(practitionerPracticeMemberships.membershipId, loaded.id))
      await tx.update(practitionerAvailabilityBlocks).set({ isActive: false, updatedAt: now }).where(eq(practitionerAvailabilityBlocks.membershipId, loaded.id))
      return
    case "emergency_contact":
      await tx.delete(clientEmergencyContacts).where(and(eq(clientEmergencyContacts.contactId, loaded.id), eq(clientEmergencyContacts.practiceId, practiceId)))
      return
    case "medical_contact":
      await tx.delete(clientMedicalContacts).where(eq(clientMedicalContacts.medicalContactId, loaded.id))
      return
    case "funding_approval":
      await tx.update(fundingApprovals).set({ isActive: false, updatedAt: now }).where(and(eq(fundingApprovals.fundingApprovalId, loaded.id), eq(fundingApprovals.practiceId, practiceId)))
      return
    case "report":
      await tx.update(fundingApprovalReportLinks).set({ simpleReportId: null, updatedAt: now }).where(eq(fundingApprovalReportLinks.simpleReportId, loaded.id))
      await tx.delete(simpleReports).where(eq(simpleReports.simpleReportId, loaded.id))
      return
    case "treatment_plan":
      await tx.update(treatmentPlans).set({ isActive: false, updatedAt: now }).where(and(eq(treatmentPlans.treatmentPlanId, loaded.id), eq(treatmentPlans.practiceId, practiceId)))
      return
    case "crisis_plan":
      await tx.update(crisisPlans).set({ isActive: false, updatedAt: now }).where(and(eq(crisisPlans.crisisPlanId, loaded.id), eq(crisisPlans.practiceId, practiceId)))
      return
  }
}

export async function whyBlocked(
  input: { kind: DeleteKind; id: string; practiceId: string },
  tx: DeleteTx
): Promise<WhyBlockedResult> {
  try {
    const loaded = await loadLocked(tx, input.kind, input.id, input.practiceId)
    if (!loaded) return { blockedReason: notFoundWording(input.kind) }
    return await runChecks(tx, input.kind, loaded, input.practiceId)
  } catch {
    return { blockedReason: CHECK_FAILED }
  }
}

export async function deleteRecord(
  input: DeleteRecordInput,
  tx: DeleteTx
): Promise<DeleteRecordResult> {
  const loaded = await loadLocked(tx, input.kind, input.id, input.practiceId)
  if (!loaded) return { error: notFoundWording(input.kind) }

  let status: WhyBlockedResult
  try {
    status = await runChecks(tx, input.kind, loaded, input.practiceId)
  } catch {
    return { blockedReason: CHECK_FAILED, clientId: loaded.clientId }
  }
  if (status.blockedReason) return { blockedReason: status.blockedReason, clientId: loaded.clientId }

  if (status.extraConfirm && !input.acknowledgeExtra) {
    if (input.kind === "client") {
      return { hasReports: true, blockedReason: CLIENT_REPORTS_CONFIRM, clientId: loaded.clientId }
    }
    return {
      blockedReason: status.confirmationMessage ?? APPOINTMENT_ATTACHED_CONFIRM,
      clientId: loaded.clientId,
    }
  }

  await removeRecord(tx, input.kind, loaded, input.practiceId)

  const rule = DELETE_RULES[input.kind]
  await tx.insert(auditEvents).values({
    practiceId: input.practiceId,
    userId: input.userId,
    clientId: loaded.clientId,
    eventType: rule.audit.eventType,
    entityType: rule.audit.entityType,
    entityId: loaded.id,
    actorMetadataJson: input.deletionReason ? { deletionReason: input.deletionReason } : null,
  })

  return { success: true, clientId: loaded.clientId }
}

/** Undo still removes a claim through the shared delete. */
export async function deleteClaimRecord(
  input: { claimId: string; practiceId: string; userId: string; clientId: string },
  executor: DeleteTx | typeof db = db
): Promise<DeleteRecordResult> {
  if (executor === db) {
    return db.transaction((tx) =>
      deleteRecord(
        { kind: "claim", id: input.claimId, practiceId: input.practiceId, userId: input.userId },
        tx
      )
    )
  }
  return deleteRecord(
    { kind: "claim", id: input.claimId, practiceId: input.practiceId, userId: input.userId },
    executor as DeleteTx
  )
}
