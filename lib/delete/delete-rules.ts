/**
 * One list of delete rules (DL.1). Every kind of record a person can delete
 * has an entry. Each "used by" entry carries its own count. A missing kind is
 * a type error. deleteRecord and whyBlocked only walk this list.
 */

import { and, count, eq, ne, sql } from "drizzle-orm"

import {
  appointmentTypes,
  appointments,
  claimTypes,
  claims,
  clientBackgrounds,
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
  sageSrDiagnosticReports,
  sessionNotes,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import type { AuditEventKind } from "@/lib/audit/events"
import { cascadeDeleteAppointment, getAppointmentCascadeSummary } from "@/lib/appointments/cascade-delete"
import { toEvent } from "@/lib/client-background/map"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import { DELETE_KIND_LABELS, DELETE_KINDS, type DeleteKind } from "@/lib/delete/delete-kinds"
import type { DeleteTx, FindInput, FoundRecord } from "@/lib/delete/delete-tx"
import { APPOINTMENT_ATTACHED_CONFIRM, CLIENT_REPORTS_CONFIRM, counted, usesCount } from "@/lib/delete/delete-wording"
import { PROTECTED_TEMPLATE_KEYS } from "@/lib/email/templates"
import { APPROVAL_STATUSES } from "@/lib/funding/format"
import {
  MEDICAL_CONTACT_IN_USE_MESSAGE,
  MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE,
  medicalContactSupervisesHistoryMedication,
} from "@/lib/medical-contacts/rules"
import { repointAssessmentInstancesToNewVersion } from "@/lib/session-notes/commit"
import { SESSION_NOTE_STATUSES } from "@/lib/session-notes/constants"
import { InternalError } from "@/lib/ui/user-message"

export type UsedByCheck = {
  id: string
  links: string[]
  wording: (count: number) => string
  count: (tx: DeleteTx, record: FoundRecord) => Promise<number>
}

export type AsksAgain = {
  needed: (tx: DeleteTx, record: FoundRecord) => Promise<boolean>
  /** The warning shown in the Delete dialog. */
  wording: (tx: DeleteTx, record: FoundRecord) => Promise<string>
  /** The refusal when Delete is asked without that confirmation. */
  refusal: string
  hasReports?: boolean
}

export type DeleteRule = {
  nameOnScreen: string
  table: string
  notFound: string
  find: (tx: DeleteTx, input: FindInput) => Promise<FoundRecord | null>
  usedBy: "nothing" | UsedByCheck[]
  nothingReason?: string
  finished?: { wording: string; isFinished: (record: FoundRecord) => boolean }
  asksAgain?: AsksAgain
  notBlocking: { link: string; reason: string }[]
  remove: "hidden" | "erased"
  goesWith: string[]
  takeAway: (tx: DeleteTx, record: FoundRecord) => Promise<{ restoredVersionId?: string }>
  audit: Extract<AuditEventKind, { eventType: `${string}.deleted` }>
}

const ACTIVE_APPROVAL_STATUS = APPROVAL_STATUSES[0]
const DRAFT_NOTE = SESSION_NOTE_STATUSES[0]

async function total(run: Promise<{ total: number | string | null }[]>): Promise<number> {
  const [row] = await run
  const n = Number(row?.total ?? 0)
  if (!Number.isFinite(n)) throw new InternalError("Delete check failed.")
  return n
}

function clientClause(clientId: string | undefined, column: Parameters<typeof eq>[0]) {
  return clientId ? eq(column, clientId) : undefined
}

const clientNotBlocking: DeleteRule["notBlocking"] = [
  { link: "assessment_instances.client_id", reason: "Client delete is already blocked by appointments, notes, approvals, plans and claims. Assessments are not a separate block today." },
  { link: "assessment_access_links.client_id", reason: "Client links stay with the hidden client. Not a block today." },
  { link: "client_link_sessions.client_id", reason: "Client link sessions stay with the hidden client. Not a block today." },
  { link: "assessment_responses.client_id", reason: "Answers stay with the hidden client. Not a block today." },
  { link: "assessment_results.client_id", reason: "Results stay with the hidden client. Not a block today." },
  { link: "simple_reports.client_id", reason: "Reports do not block. Delete asks again first when the client has reports." },
  { link: "audit_events.client_id", reason: "The audit log is kept. It does not block a delete." },
  { link: "battery_instances.client_id", reason: "Batteries stay with the hidden client. Not a block today." },
  { link: "client_emergency_contacts.client_id", reason: "Emergency contacts stay with the hidden client. Not a block today." },
  { link: "communications.client_id", reason: "Sent communications stay. Not a block today." },
  { link: "diagnostic_battery_instances.client_id", reason: "Diagnostic batteries stay with the hidden client. Not a block today." },
  { link: "sage_sr_diagnostic_reports.client_id", reason: "SAGE-SR diagnostic reports stay with the hidden client. Not a block today." },
  { link: "client_backgrounds.client_id", reason: "The living background stays with the hidden client. Not a block today." },
  { link: "client_relationship_records.client_id", reason: "Background people stay with the hidden client. Not a block today." },
  { link: "client_relationship_blocks.client_id", reason: "Background relationships stay with the hidden client. Not a block today." },
  { link: "client_history_issues.client_id", reason: "History issues stay with the hidden client. Not a block today." },
  { link: "client_event_records.client_id", reason: "History events stay with the hidden client. Not a block today." },
  { link: "client_background_interviews.client_id", reason: "Interviews stay with the hidden client. Not a block today." },
  { link: "agreement_acceptances.client_id", reason: "Agreement acceptances stay. Not a block today." },
  { link: "client_medical_contacts.client_id", reason: "Medical contacts stay with the hidden client. Not a block today." },
]

async function hide(
  tx: DeleteTx,
  table: { isActive: unknown; updatedAt: unknown },
  idColumn: Parameters<typeof eq>[0],
  practiceColumn: Parameters<typeof eq>[0] | null,
  record: FoundRecord
) {
  const now = new Date()
  const where = practiceColumn
    ? and(eq(idColumn, record.id), eq(practiceColumn, record.practiceId))
    : eq(idColumn, record.id)
  await tx.update(table as never).set({ isActive: false, updatedAt: now } as never).where(where)
  return {}
}

export const DELETE_RULES: Record<DeleteKind, DeleteRule> = {
  client: {
    nameOnScreen: DELETE_KIND_LABELS.client,
    table: "clients",
    notFound: "Client not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: clients.clientId }).from(clients).where(and(eq(clients.clientId, input.id), eq(clients.practiceId, input.practiceId), eq(clients.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.id } : null
    },
    usedBy: [
      { id: "active_appointments", links: ["appointments.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active appointment", "active appointments")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(appointments).where(and(eq(appointments.clientId, record.id), eq(appointments.practiceId, record.practiceId), sql`${appointments.status} != 'cancelled'`))) },
      { id: "draft_session_notes", links: ["session_notes.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "non-finalised session note", "non-finalised session notes")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(sessionNotes).where(and(eq(sessionNotes.clientId, record.id), eq(sessionNotes.practiceId, record.practiceId), eq(sessionNotes.status, DRAFT_NOTE), eq(sessionNotes.isActive, true)))) },
      { id: "active_approvals", links: ["funding_approvals.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active funding approval", "active funding approvals")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.clientId, record.id), eq(fundingApprovals.practiceId, record.practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS)))) },
      { id: "crisis_plans", links: ["crisis_plans.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "draft crisis plan", "draft crisis plans")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(crisisPlans).where(and(eq(crisisPlans.clientId, record.id), eq(crisisPlans.practiceId, record.practiceId), eq(crisisPlans.status, "draft")))) },
      { id: "treatment_plans", links: ["treatment_plans.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "draft treatment plan", "draft treatment plans")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(treatmentPlans).where(and(eq(treatmentPlans.clientId, record.id), eq(treatmentPlans.practiceId, record.practiceId), eq(treatmentPlans.status, "draft")))) },
      { id: "claims", links: ["claims.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active claim", "active claims")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(claims).where(and(eq(claims.clientId, record.id), eq(claims.practiceId, record.practiceId), eq(claims.isActive, true)))) },
    ],
    asksAgain: {
      needed: async (tx, record) => {
        const reports = await total(tx.select({ total: count() }).from(simpleReports).where(and(eq(simpleReports.clientId, record.id), eq(simpleReports.practiceId, record.practiceId), ne(simpleReports.reportStatus, "deleted"))))
        const crisis = await total(tx.select({ total: count() }).from(crisisPlans).where(and(eq(crisisPlans.clientId, record.id), eq(crisisPlans.practiceId, record.practiceId), eq(crisisPlans.status, "finalised"))))
        const treatment = await total(tx.select({ total: count() }).from(treatmentPlans).where(and(eq(treatmentPlans.clientId, record.id), eq(treatmentPlans.practiceId, record.practiceId), eq(treatmentPlans.status, "finalised"))))
        return reports + crisis + treatment > 0
      },
      wording: async () => 'This client has reports or plans on file. They are kept, but hidden with the client. You must type the word "DELETE" below to confirm you understand this action cannot be undone.',
      refusal: CLIENT_REPORTS_CONFIRM,
      hasReports: true,
    },
    notBlocking: clientNotBlocking,
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, clients, clients.clientId, clients.practiceId, record),
    audit: { eventType: "client.deleted", entityType: "client" },
  },
  appointment: {
    nameOnScreen: DELETE_KIND_LABELS.appointment,
    table: "appointments",
    notFound: "Appointment not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: appointments.appointmentId, clientId: appointments.clientId }).from(appointments).where(and(eq(appointments.appointmentId, input.id), eq(appointments.practiceId, input.practiceId), clientClause(input.clientId, appointments.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId } : null
    },
    usedBy: [
      { id: "session_notes", links: ["session_notes.appointment_id"], wording: (n) => `Cannot delete: this appointment has ${counted(n, "session note", "session notes")}. Notes are kept as part of the clinical record. Change its status to Cancelled instead.`, count: (tx, record) => total(tx.select({ total: count() }).from(sessionNotes).where(and(eq(sessionNotes.appointmentId, record.id), eq(sessionNotes.isActive, true)))) },
    ],
    asksAgain: {
      needed: async (tx, record) => {
        const summary = await getAppointmentCascadeSummary(record.id, record.practiceId, tx)
        return summary.assessmentInstanceCount > 0
      },
      wording: async (tx, record) => {
        const summary = await getAppointmentCascadeSummary(record.id, record.practiceId, tx)
        const parts: string[] = []
        if (summary.assessmentInstanceCount > 0) {
          parts.push(`${summary.assessmentInstanceCount} assessment${summary.assessmentInstanceCount === 1 ? "" : "s"}`)
        }
        return `This appointment has ${parts.join(" and ")} attached. Deleting it will permanently remove all of it as well. You must type the word "DELETE" below to confirm you understand this action cannot be undone.`
      },
      refusal: APPOINTMENT_ATTACHED_CONFIRM,
    },
    notBlocking: [
      { link: "assessment_instances.appointment_id", reason: "Assessments go with the appointment after the extra confirmation. They do not block." },
    ],
    remove: "erased",
    goesWith: ["assessments", "batteries", "access links"],
    takeAway: async (tx, record) => {
      await cascadeDeleteAppointment(tx, record.id, record.practiceId)
      return {}
    },
    audit: { eventType: "appointment.deleted", entityType: "appointment" },
  },
  session_note: {
    nameOnScreen: DELETE_KIND_LABELS.session_note,
    table: "session_notes",
    notFound: "Session note not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: sessionNotes.sessionNoteId, clientId: sessionNotes.clientId, status: sessionNotes.status, previousVersionId: sessionNotes.previousVersionId }).from(sessionNotes).where(and(eq(sessionNotes.sessionNoteId, input.id), eq(sessionNotes.practiceId, input.practiceId), eq(sessionNotes.isActive, true), clientClause(input.clientId, sessionNotes.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, status: row.status, previousVersionId: row.previousVersionId } : null
    },
    usedBy: "nothing",
    nothingReason: "A draft session note is not used by another record. A finalised note is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this session note has been finalised. Finalised notes are retained as part of the clinical record.",
      isFinished: (record) => record.status === "finalised",
    },
    notBlocking: [
      { link: "assessment_instances.session_note_id", reason: "Assessments on a draft go back to the previous version when that draft is deleted. They do not block." },
      { link: "session_notes.previous_version_id", reason: "The previous version comes back as current when a draft version is deleted. It does not block." },
    ],
    remove: "hidden",
    goesWith: ["the previous version, when this draft replaced one"],
    takeAway: async (tx, record) => {
      const now = new Date()
      await tx.update(sessionNotes).set({ isActive: false, isCurrentVersion: false, updatedAt: now }).where(and(eq(sessionNotes.sessionNoteId, record.id), eq(sessionNotes.practiceId, record.practiceId)))
      if (!record.previousVersionId) return {}
      await tx.update(sessionNotes).set({ isCurrentVersion: true, updatedAt: now }).where(and(eq(sessionNotes.sessionNoteId, record.previousVersionId), eq(sessionNotes.practiceId, record.practiceId)))
      await repointAssessmentInstancesToNewVersion({
        fromSessionNoteId: record.id,
        toSessionNoteId: record.previousVersionId,
        client: tx,
      })
      return { restoredVersionId: record.previousVersionId }
    },
    audit: { eventType: "session_note.deleted", entityType: "session_note" },
  },
  claim: {
    nameOnScreen: DELETE_KIND_LABELS.claim,
    table: "claims",
    notFound: "Claim not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: claims.claimId, clientId: claims.clientId }).from(claims).where(and(eq(claims.claimId, input.id), eq(claims.practiceId, input.practiceId), eq(claims.isActive, true), clientClause(input.clientId, claims.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId } : null
    },
    usedBy: [
      { id: "approvals", links: ["funding_approvals.claim_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active funding approval", "active funding approvals")} this claim.`, count: (tx, record) => total(tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.claimId, record.id), eq(fundingApprovals.practiceId, record.practiceId), eq(fundingApprovals.isActive, true)))) },
      { id: "appointments_through_approvals", links: ["appointments.funding_approval_id"], wording: (n) => `Cannot delete: ${counted(n, "active appointment is", "active appointments are")} linked to funding approvals using this claim.`, count: (tx, record) => total(tx.select({ total: count() }).from(appointments).innerJoin(fundingApprovals, eq(appointments.fundingApprovalId, fundingApprovals.fundingApprovalId)).where(and(eq(fundingApprovals.claimId, record.id), eq(fundingApprovals.practiceId, record.practiceId), eq(fundingApprovals.isActive, true), eq(appointments.practiceId, record.practiceId), sql`${appointments.status} != 'cancelled'`))) },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, claims, claims.claimId, claims.practiceId, record),
    audit: { eventType: "claim.deleted", entityType: "claim" },
  },
  claim_type: {
    nameOnScreen: DELETE_KIND_LABELS.claim_type,
    table: "claim_types",
    notFound: "Claim type not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: claimTypes.claimTypeId }).from(claimTypes).where(and(eq(claimTypes.claimTypeId, input.id), eq(claimTypes.practiceId, input.practiceId), eq(claimTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: [
      { id: "active_claims", links: ["claims.claim_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active claim", "active claims")} this type.`, count: (tx, record) => total(tx.select({ total: count() }).from(claims).where(and(eq(claims.claimTypeId, record.id), eq(claims.practiceId, record.practiceId), eq(claims.isActive, true)))) },
    ],
    notBlocking: [
      { link: "funding_approval_types.claim_type_id", reason: "A funding approval type of this claim type is not blocked today. Ben has not been asked." },
      { link: "appointment_types.claim_type_id", reason: "An appointment type of this claim type is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, claimTypes, claimTypes.claimTypeId, claimTypes.practiceId, record),
    audit: { eventType: "claim_type.deleted", entityType: "claim_type" },
  },
  funding_approval_type: {
    nameOnScreen: DELETE_KIND_LABELS.funding_approval_type,
    table: "funding_approval_types",
    notFound: "Funding approval type not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: fundingApprovalTypes.fundingApprovalTypeId }).from(fundingApprovalTypes).where(and(eq(fundingApprovalTypes.fundingApprovalTypeId, input.id), eq(fundingApprovalTypes.practiceId, input.practiceId), eq(fundingApprovalTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: [
      { id: "active_approvals", links: ["funding_approvals.funding_approval_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active funding approval", "active funding approvals")} this type.`, count: (tx, record) => total(tx.select({ total: count() }).from(fundingApprovals).where(and(eq(fundingApprovals.fundingApprovalTypeId, record.id), eq(fundingApprovals.practiceId, record.practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS)))) },
    ],
    notBlocking: [
      { link: "funding_approval_type_reports.funding_approval_type_id", reason: "Report requirements belong to the type. They do not block hiding it today." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, fundingApprovalTypes, fundingApprovalTypes.fundingApprovalTypeId, fundingApprovalTypes.practiceId, record),
    audit: { eventType: "funding_approval_type.deleted", entityType: "funding_approval_type" },
  },
  appointment_type: {
    nameOnScreen: DELETE_KIND_LABELS.appointment_type,
    table: "appointment_types",
    notFound: "Appointment type not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: appointmentTypes.appointmentTypeId }).from(appointmentTypes).where(and(eq(appointmentTypes.appointmentTypeId, input.id), eq(appointmentTypes.practiceId, input.practiceId), eq(appointmentTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: [
      { id: "active_appointments", links: ["appointments.appointment_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active appointment", "active appointments")} this type.`, count: (tx, record) => total(tx.select({ total: count() }).from(appointments).where(and(eq(appointments.appointmentTypeId, record.id), eq(appointments.practiceId, record.practiceId), sql`${appointments.status} != 'cancelled'`))) },
    ],
    notBlocking: [
      { link: "appointment_type_fees.appointment_type_id", reason: "Fees belong to the type. They do not block hiding it today." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, appointmentTypes, appointmentTypes.appointmentTypeId, appointmentTypes.practiceId, record),
    audit: { eventType: "appointment_type.deleted", entityType: "appointment_type" },
  },
  report_type: {
    nameOnScreen: DELETE_KIND_LABELS.report_type,
    table: "report_types",
    notFound: "Report type not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: reportTypes.reportTypeId, name: reportTypes.name }).from(reportTypes).where(and(eq(reportTypes.reportTypeId, input.id), eq(reportTypes.practiceId, input.practiceId), eq(reportTypes.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null, reportTypeName: row.name } : null
    },
    usedBy: [
      { id: "approval_type_requirements", links: ["funding_approval_type_reports.report_type_id", "funding_approval_type_reports.report_type"], wording: () => "Cannot delete: this report type is used in funding approval type requirements.", count: async (tx, record) => {
        const [usage] = await tx.select({ id: fundingApprovalTypeReports.reportRequirementId }).from(fundingApprovalTypeReports).where(eq(fundingApprovalTypeReports.reportType, record.reportTypeName ?? "")).limit(1)
        return usage ? 1 : 0
      } },
    ],
    notBlocking: [
      { link: "funding_approval_report_links.report_type_id", reason: "A funding approval report link is not blocked today. Ben has not been asked." },
      { link: "simple_reports.report_type_id", reason: "A saved report of this type is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, reportTypes, reportTypes.reportTypeId, reportTypes.practiceId, record),
    audit: { eventType: "report_type.deleted", entityType: "report_type" },
  },
  professional: {
    nameOnScreen: DELETE_KIND_LABELS.professional,
    table: "professionals",
    notFound: "Professional not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: professionals.professionalId }).from(professionals).where(and(eq(professionals.professionalId, input.id), eq(professionals.practiceId, input.practiceId), eq(professionals.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: [
      { id: "referrer_on_approvals", links: ["funding_approvals.referrer_id"], wording: (n) => `Cannot delete: professional is referrer on ${counted(n, "active funding approval", "active funding approvals")}.`, count: (tx, record) => total(tx.select({ total: count() }).from(fundingApprovals).innerJoin(claims, eq(fundingApprovals.claimId, claims.claimId)).innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId)).where(and(eq(fundingApprovals.referrerId, record.id), eq(fundingApprovals.practiceId, record.practiceId), eq(fundingApprovals.isActive, true), eq(fundingApprovals.approvalStatus, ACTIVE_APPROVAL_STATUS), eq(claimTypes.code, "medicare")))) },
      { id: "client_links", links: ["client_medical_contacts.professional_id", "client_event_records.prescriber_professional_id"], wording: (n) => `Cannot delete: this professional is linked to ${counted(n, "client", "clients")}.`, count: async (tx, record) => {
        const contactClients = await tx.select({ clientId: clientMedicalContacts.clientId }).from(clientMedicalContacts).innerJoin(clients, eq(clientMedicalContacts.clientId, clients.clientId)).where(and(eq(clientMedicalContacts.professionalId, record.id), eq(clientMedicalContacts.practiceId, record.practiceId), eq(clients.isActive, true)))
        const eventClients = await tx.select({ clientId: clientEventRecords.clientId }).from(clientEventRecords).innerJoin(clients, eq(clientEventRecords.clientId, clients.clientId)).where(and(eq(clientEventRecords.prescriberProfessionalId, record.id), eq(clientEventRecords.practiceId, record.practiceId), eq(clients.isActive, true)))
        return new Set([...contactClients, ...eventClients].map((row) => row.clientId)).size
      } },
    ],
    notBlocking: [
      { link: "professional_organisation_links.professional_id", reason: "Organisation links belong to the professional. They do not block hiding the professional today." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, professionals, professionals.professionalId, professionals.practiceId, record),
    audit: { eventType: "professional.deleted", entityType: "professional" },
  },
  organisation: {
    nameOnScreen: DELETE_KIND_LABELS.organisation,
    table: "professional_organisations",
    notFound: "Organisation not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: professionalOrganisations.organisationId }).from(professionalOrganisations).where(and(eq(professionalOrganisations.organisationId, input.id), eq(professionalOrganisations.practiceId, input.practiceId), eq(professionalOrganisations.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: [
      { id: "claims", links: ["claims.insurance_organisation_id"], wording: (n) => `Cannot delete: ${n === 1 ? "1 claim requires" : `${n} claims require`} this organisation. All claims must have an organisation.`, count: (tx, record) => total(tx.select({ total: count() }).from(claims).where(and(eq(claims.insuranceOrganisationId, record.id), eq(claims.practiceId, record.practiceId), eq(claims.isActive, true)))) },
      { id: "professionals", links: ["professional_organisation_links.organisation_id"], wording: (n) => `Cannot delete: ${n === 1 ? "1 professional works" : `${n} professionals work`} at this organisation.`, count: (tx, record) => total(tx.select({ total: count() }).from(professionalOrganisationLinks).innerJoin(professionals, eq(professionalOrganisationLinks.professionalId, professionals.professionalId)).where(and(eq(professionalOrganisationLinks.organisationId, record.id), eq(professionals.practiceId, record.practiceId), eq(professionals.isActive, true)))) },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, professionalOrganisations, professionalOrganisations.organisationId, professionalOrganisations.practiceId, record),
    audit: { eventType: "organisation.deleted", entityType: "organisation" },
  },
  email_template: {
    nameOnScreen: DELETE_KIND_LABELS.email_template,
    table: "email_templates",
    notFound: "Email template not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: emailTemplates.emailTemplateId, templateKey: emailTemplates.templateKey }).from(emailTemplates).where(and(eq(emailTemplates.emailTemplateId, input.id), eq(emailTemplates.practiceId, input.practiceId), eq(emailTemplates.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null, templateKey: row.templateKey } : null
    },
    usedBy: [
      { id: "system_template", links: [], wording: () => "This system template cannot be deleted.", count: async (_tx, record) => (record.templateKey && PROTECTED_TEMPLATE_KEYS.includes(record.templateKey) ? 1 : 0) },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, emailTemplates, emailTemplates.emailTemplateId, emailTemplates.practiceId, record),
    audit: { eventType: "email_template.deleted", entityType: "email_template" },
  },
  membership: {
    nameOnScreen: DELETE_KIND_LABELS.membership,
    table: "practitioner_practice_memberships",
    notFound: "Membership not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: practitionerPracticeMemberships.membershipId }).from(practitionerPracticeMemberships).where(and(eq(practitionerPracticeMemberships.membershipId, input.id), eq(practitionerPracticeMemberships.practiceId, input.practiceId), eq(practitionerPracticeMemberships.isActive, true))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: null } : null
    },
    usedBy: "nothing",
    nothingReason: "A membership is not blocked today. Future appointments and appointment types that name this membership are not a block. Ben has not been asked.",
    notBlocking: [
      { link: "practitioner_availability_blocks.membership_id", reason: "Hours go with the membership. They do not block." },
      { link: "appointments.membership_id", reason: "Appointments that name this membership are not blocked today. Ben has not been asked." },
      { link: "appointment_types.membership_id", reason: "Appointment types that name this membership are not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: ["hours"],
    takeAway: async (tx, record) => {
      const now = new Date()
      await tx.update(practitionerPracticeMemberships).set({ isActive: false, updatedAt: now }).where(eq(practitionerPracticeMemberships.membershipId, record.id))
      await tx.update(practitionerAvailabilityBlocks).set({ isActive: false, updatedAt: now }).where(eq(practitionerAvailabilityBlocks.membershipId, record.id))
      return {}
    },
    audit: { eventType: "membership.deleted", entityType: "membership" },
  },
  emergency_contact: {
    nameOnScreen: DELETE_KIND_LABELS.emergency_contact,
    table: "client_emergency_contacts",
    notFound: "Emergency contact not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: clientEmergencyContacts.contactId, clientId: clientEmergencyContacts.clientId }).from(clientEmergencyContacts).where(and(eq(clientEmergencyContacts.contactId, input.id), eq(clientEmergencyContacts.practiceId, input.practiceId), clientClause(input.clientId, clientEmergencyContacts.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId } : null
    },
    usedBy: "nothing",
    nothingReason: "An emergency contact is not used by another record.",
    notBlocking: [],
    remove: "erased",
    goesWith: [],
    takeAway: async (tx, record) => {
      await tx.delete(clientEmergencyContacts).where(and(eq(clientEmergencyContacts.contactId, record.id), eq(clientEmergencyContacts.practiceId, record.practiceId)))
      return {}
    },
    audit: { eventType: "emergency_contact.deleted", entityType: "client_emergency_contact" },
  },
  medical_contact: {
    nameOnScreen: DELETE_KIND_LABELS.medical_contact,
    table: "client_medical_contacts",
    notFound: "Treating professional not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: clientMedicalContacts.medicalContactId, clientId: clientMedicalContacts.clientId, professionalId: clientMedicalContacts.professionalId }).from(clientMedicalContacts).where(and(eq(clientMedicalContacts.medicalContactId, input.id), eq(clientMedicalContacts.practiceId, input.practiceId), clientClause(input.clientId, clientMedicalContacts.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, professionalId: row.professionalId } : null
    },
    usedBy: [
      { id: "supervises_current_medication", links: ["client_backgrounds.medication_json"], wording: () => MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE, count: async (tx, record) => {
        if (!record.clientId || !record.professionalId) return 0
        const [bg] = await tx.select({ medicationJson: clientBackgrounds.medicationJson }).from(clientBackgrounds).where(and(eq(clientBackgrounds.clientId, record.clientId), eq(clientBackgrounds.practiceId, record.practiceId))).limit(1)
        const contactIds = await tx.select({ professionalId: clientMedicalContacts.professionalId }).from(clientMedicalContacts).where(and(eq(clientMedicalContacts.clientId, record.clientId), eq(clientMedicalContacts.practiceId, record.practiceId)))
        const medication = sanitizeMedicationSupervision(bg?.medicationJson, contactIds.map((row) => row.professionalId))
        return medication.takingMedication === "yes" && medication.supervisingProfessionalId === record.professionalId ? 1 : 0
      } },
      { id: "supervises_history_medication", links: ["client_event_records.prescriber_professional_id"], wording: () => MEDICAL_CONTACT_IN_USE_MESSAGE, count: async (tx, record) => {
        if (!record.clientId || !record.professionalId) return 0
        const eventRows = await tx.select().from(clientEventRecords).where(and(eq(clientEventRecords.clientId, record.clientId), eq(clientEventRecords.practiceId, record.practiceId), eq(clientEventRecords.eventType, "medication")))
        return medicalContactSupervisesHistoryMedication(eventRows.map((row) => toEvent(row)), record.professionalId) ? 1 : 0
      } },
    ],
    notBlocking: [],
    remove: "erased",
    goesWith: [],
    takeAway: async (tx, record) => {
      await tx.delete(clientMedicalContacts).where(eq(clientMedicalContacts.medicalContactId, record.id))
      return {}
    },
    audit: { eventType: "client_medical_contact.deleted", entityType: "client_medical_contact" },
  },
  funding_approval: {
    nameOnScreen: DELETE_KIND_LABELS.funding_approval,
    table: "funding_approvals",
    notFound: "Funding approval not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: fundingApprovals.fundingApprovalId, clientId: fundingApprovals.clientId }).from(fundingApprovals).where(and(eq(fundingApprovals.fundingApprovalId, input.id), eq(fundingApprovals.practiceId, input.practiceId), eq(fundingApprovals.isActive, true), clientClause(input.clientId, fundingApprovals.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId } : null
    },
    usedBy: [
      { id: "active_appointments", links: ["appointments.funding_approval_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active appointment", "active appointments")} this approval.`, count: (tx, record) => total(tx.select({ total: count() }).from(appointments).where(and(eq(appointments.fundingApprovalId, record.id), eq(appointments.practiceId, record.practiceId), sql`${appointments.status} != 'cancelled'`))) },
    ],
    notBlocking: [
      { link: "funding_approval_report_links.funding_approval_id", reason: "Report links belong to the approval. They do not block hiding it today." },
      { link: "simple_reports.funding_approval_id", reason: "A report that names this approval is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: (tx, record) => hide(tx, fundingApprovals, fundingApprovals.fundingApprovalId, fundingApprovals.practiceId, record),
    audit: { eventType: "funding_approval.deleted", entityType: "funding_approval" },
  },
  report: {
    nameOnScreen: DELETE_KIND_LABELS.report,
    table: "simple_reports",
    notFound: "Report not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: simpleReports.simpleReportId, clientId: simpleReports.clientId, status: simpleReports.reportStatus }).from(simpleReports).where(and(eq(simpleReports.simpleReportId, input.id), eq(simpleReports.practiceId, input.practiceId), ne(simpleReports.reportStatus, "deleted"), clientClause(input.clientId, simpleReports.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, status: row.status } : null
    },
    usedBy: "nothing",
    nothingReason: "A draft report is not used by another record. A finalised report is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this report has been finalised. Finalised reports are retained as part of the clinical record.",
      isFinished: (record) => record.status === "finalised",
    },
    notBlocking: [
      { link: "funding_approval_report_links.simple_report_id", reason: "The approval link is cleared in the same transaction. It does not block." },
      { link: "simple_reports.previous_version_id", reason: "An earlier version of the same report is not a block today." },
    ],
    remove: "hidden",
    goesWith: ["funding approval report link"],
    takeAway: async (tx, record) => {
      const now = new Date()
      await tx.update(fundingApprovalReportLinks).set({ simpleReportId: null, updatedAt: now }).where(eq(fundingApprovalReportLinks.simpleReportId, record.id))
      await tx.update(simpleReports).set({ reportStatus: "deleted", isCurrentVersion: false, updatedAt: now }).where(eq(simpleReports.simpleReportId, record.id))
      return {}
    },
    audit: { eventType: "report.deleted", entityType: "simple_report" },
  },
  sage_sr_report: {
    nameOnScreen: DELETE_KIND_LABELS.sage_sr_report,
    table: "sage_sr_diagnostic_reports",
    notFound: "Report not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: sageSrDiagnosticReports.sageSrDiagnosticReportId, clientId: sageSrDiagnosticReports.clientId, status: sageSrDiagnosticReports.reportStatus }).from(sageSrDiagnosticReports).where(and(eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, input.id), eq(sageSrDiagnosticReports.practiceId, input.practiceId), ne(sageSrDiagnosticReports.reportStatus, "deleted"), clientClause(input.clientId, sageSrDiagnosticReports.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, status: row.status } : null
    },
    usedBy: "nothing",
    nothingReason: "A draft SAGE-SR report is not used by another record. A finalised one is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this report has been finalised. Finalised reports are retained as part of the clinical record.",
      isFinished: (record) => record.status === "finalised",
    },
    notBlocking: [
      { link: "sage_sr_diagnostic_reports.previous_version_id", reason: "The finalised version before a draft stays the one in use. It does not block." },
    ],
    remove: "hidden",
    goesWith: [],
    takeAway: async (tx, record) => {
      await tx.update(sageSrDiagnosticReports).set({ reportStatus: "deleted", isCurrentVersion: false, updatedAt: new Date() }).where(eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, record.id))
      return {}
    },
    audit: { eventType: "report.deleted", entityType: "sage_sr_diagnostic_report" },
  },
  treatment_plan: {
    nameOnScreen: DELETE_KIND_LABELS.treatment_plan,
    table: "treatment_plans",
    notFound: "Treatment plan not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: treatmentPlans.treatmentPlanId, clientId: treatmentPlans.clientId, status: treatmentPlans.status }).from(treatmentPlans).where(and(eq(treatmentPlans.treatmentPlanId, input.id), eq(treatmentPlans.practiceId, input.practiceId), ne(treatmentPlans.status, "discarded"), clientClause(input.clientId, treatmentPlans.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, status: row.status } : null
    },
    usedBy: "nothing",
    nothingReason: "A draft treatment plan is not used by another record. A finalised one is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this treatment plan has been finalised. Finalised plans are kept as part of the clinical record.",
      isFinished: (record) => record.status === "finalised",
    },
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    takeAway: async (tx, record) => {
      await tx.update(treatmentPlans).set({ status: "discarded", isActive: false, updatedAt: new Date() }).where(and(eq(treatmentPlans.treatmentPlanId, record.id), eq(treatmentPlans.practiceId, record.practiceId)))
      return {}
    },
    audit: { eventType: "treatment_plan.deleted", entityType: "treatment_plan" },
  },
  crisis_plan: {
    nameOnScreen: DELETE_KIND_LABELS.crisis_plan,
    table: "crisis_plans",
    notFound: "Crisis plan not found.",
    find: async (tx, input) => {
      const [row] = await tx.select({ id: crisisPlans.crisisPlanId, clientId: crisisPlans.clientId, status: crisisPlans.status }).from(crisisPlans).where(and(eq(crisisPlans.crisisPlanId, input.id), eq(crisisPlans.practiceId, input.practiceId), ne(crisisPlans.status, "discarded"), clientClause(input.clientId, crisisPlans.clientId))).for("update").limit(1)
      return row ? { id: row.id, practiceId: input.practiceId, clientId: row.clientId, status: row.status } : null
    },
    usedBy: "nothing",
    nothingReason: "A draft crisis plan is not used by another record. A finalised one is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this crisis plan has been finalised. Finalised plans are kept as part of the clinical record.",
      isFinished: (record) => record.status === "finalised",
    },
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    takeAway: async (tx, record) => {
      await tx.update(crisisPlans).set({ status: "discarded", isActive: false, updatedAt: new Date() }).where(and(eq(crisisPlans.crisisPlanId, record.id), eq(crisisPlans.practiceId, record.practiceId)))
      return {}
    },
    audit: { eventType: "crisis_plan.deleted", entityType: "crisis_plan" },
  },
}

for (const kind of DELETE_KINDS) {
  const rule = DELETE_RULES[kind]
  if (rule.usedBy === "nothing" && !rule.nothingReason) {
    throw new InternalError(`Delete rule ${kind} says nothing blocks it, without a reason.`)
  }
}

export function coveredLinks(kind: DeleteKind): Set<string> {
  const rule = DELETE_RULES[kind]
  const links = new Set(rule.notBlocking.map((row) => row.link))
  if (rule.usedBy !== "nothing") {
    for (const check of rule.usedBy) {
      for (const link of check.links) links.add(link)
    }
  }
  if (rule.asksAgain && kind === "client") links.add("simple_reports.client_id")
  return links
}
