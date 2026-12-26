/**
 * One list of delete rules (DL.1). Every kind of record a person can delete
 * has an entry. A missing kind is a type error.
 */

import type { DeleteKind } from "@/lib/delete/delete-kinds"
import { DELETE_KINDS } from "@/lib/delete/delete-kinds"
import {
  counted,
  usesCount,
} from "@/lib/delete/delete-wording"
import { InternalError } from "@/lib/ui/user-message"

export type UsedByCheck = {
  id: string
  /** Schema links this check covers, as table.column. */
  links: string[]
  wording: (count: number) => string
}

export type DeleteRule = {
  nameOnScreen: string
  table: string
  usedBy: "nothing" | UsedByCheck[]
  nothingReason?: string
  finished?: { wording: string }
  /** Links the schema shows that do not block today, each with a reason. */
  notBlocking: { link: string; reason: string }[]
  remove: "hidden" | "erased"
  goesWith: string[]
  audit: { eventType: string; entityType: string }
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

export const DELETE_RULES: Record<DeleteKind, DeleteRule> = {
  client: {
    nameOnScreen: "Client",
    table: "clients",
    usedBy: [
      { id: "active_appointments", links: ["appointments.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active appointment", "active appointments")}.` },
      { id: "draft_session_notes", links: ["session_notes.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "non-finalised session note", "non-finalised session notes")}.` },
      { id: "active_approvals", links: ["funding_approvals.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active funding approval", "active funding approvals")}.` },
      { id: "crisis_plans", links: ["crisis_plans.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active crisis plan", "active crisis plans")}.` },
      { id: "treatment_plans", links: ["treatment_plans.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active treatment plan", "active treatment plans")}.` },
      { id: "claims", links: ["claims.client_id"], wording: (n) => `Cannot delete: client has ${counted(n, "active claim", "active claims")}.` },
    ],
    notBlocking: clientNotBlocking,
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "client.deleted", entityType: "client" },
  },
  appointment: {
    nameOnScreen: "Appointment",
    table: "appointments",
    usedBy: "nothing",
    nothingReason: "An appointment is not blocked by what is attached. Delete asks again first, then erases the appointment and everything that goes with it.",
    notBlocking: [
      { link: "session_notes.appointment_id", reason: "Session notes go with the appointment after the extra confirmation. They do not block." },
      { link: "assessment_instances.appointment_id", reason: "Assessments go with the appointment after the extra confirmation. They do not block." },
    ],
    remove: "erased",
    goesWith: ["session notes", "assessments", "batteries", "access links"],
    audit: { eventType: "appointment.deleted", entityType: "appointment" },
  },
  session_note: {
    nameOnScreen: "Session note",
    table: "session_notes",
    usedBy: "nothing",
    nothingReason: "A draft session note is not used by another record. A finalised note is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this session note has been finalised. Finalised notes are retained as part of the clinical record.",
    },
    notBlocking: [
      { link: "assessment_instances.session_note_id", reason: "An assessment linked to a session note does not block deleting a draft note today." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "session_note.deleted", entityType: "session_note" },
  },
  claim: {
    nameOnScreen: "Claim",
    table: "claims",
    usedBy: [
      { id: "approvals", links: ["funding_approvals.claim_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active funding approval", "active funding approvals")} this claim.` },
      { id: "appointments_through_approvals", links: ["appointments.funding_approval_id"], wording: (n) => `Cannot delete: ${counted(n, "active appointment is", "active appointments are")} linked to funding approvals using this claim.` },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "claim.deleted", entityType: "claim" },
  },
  claim_type: {
    nameOnScreen: "Claim Type",
    table: "claim_types",
    usedBy: [
      { id: "active_claims", links: ["claims.claim_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active claim", "active claims")} this type.` },
    ],
    notBlocking: [
      { link: "funding_approval_types.claim_type_id", reason: "A funding approval type of this claim type is not blocked today. Ben has not been asked." },
      { link: "appointment_types.claim_type_id", reason: "An appointment type of this claim type is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "claim_type.deleted", entityType: "claim_type" },
  },
  funding_approval_type: {
    nameOnScreen: "Funding Approval Type",
    table: "funding_approval_types",
    usedBy: [
      { id: "active_approvals", links: ["funding_approvals.funding_approval_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active funding approval", "active funding approvals")} this type.` },
    ],
    notBlocking: [
      { link: "funding_approval_type_reports.funding_approval_type_id", reason: "Report requirements belong to the type. They do not block hiding it today." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "funding_approval_type.deleted", entityType: "funding_approval_type" },
  },
  appointment_type: {
    nameOnScreen: "Appointment Type",
    table: "appointment_types",
    usedBy: [
      { id: "active_appointments", links: ["appointments.appointment_type_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active appointment", "active appointments")} this type.` },
    ],
    notBlocking: [
      { link: "appointment_type_fees.appointment_type_id", reason: "Fees belong to the type. They do not block hiding it today." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "appointment_type.deleted", entityType: "appointment_type" },
  },
  report_type: {
    nameOnScreen: "Report Type",
    table: "report_types",
    usedBy: [
      { id: "approval_type_requirements", links: ["funding_approval_type_reports.report_type_id", "funding_approval_type_reports.report_type"], wording: () => "Cannot delete: this report type is used in funding approval type requirements." },
    ],
    notBlocking: [
      { link: "funding_approval_report_links.report_type_id", reason: "A funding approval report link is not blocked today. Ben has not been asked." },
      { link: "simple_reports.report_type_id", reason: "A saved report of this type is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "report_type.deleted", entityType: "report_type" },
  },
  professional: {
    nameOnScreen: "Professional",
    table: "professionals",
    usedBy: [
      { id: "referrer_on_approvals", links: ["funding_approvals.referrer_id"], wording: (n) => `Cannot delete: professional is referrer on ${counted(n, "active funding approval", "active funding approvals")}.` },
      { id: "client_links", links: ["client_medical_contacts.professional_id", "client_event_records.prescriber_professional_id"], wording: (n) => `Cannot delete: this professional is linked to ${counted(n, "client", "clients")}.` },
    ],
    notBlocking: [
      { link: "professional_organisation_links.professional_id", reason: "Organisation links belong to the professional. They do not block hiding the professional today." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "professional.deleted", entityType: "professional" },
  },
  organisation: {
    nameOnScreen: "Organisation",
    table: "professional_organisations",
    usedBy: [
      { id: "claims", links: ["claims.insurance_organisation_id"], wording: (n) => `Cannot delete: ${n === 1 ? "1 claim requires" : `${n} claims require`} this organisation. All claims must have an organisation.` },
      { id: "professionals", links: ["professional_organisation_links.organisation_id"], wording: (n) => `Cannot delete: ${n === 1 ? "1 professional works" : `${n} professionals work`} at this organisation.` },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "organisation.deleted", entityType: "organisation" },
  },
  email_template: {
    nameOnScreen: "Email Template",
    table: "email_templates",
    usedBy: [
      { id: "system_template", links: [], wording: () => "This system template cannot be deleted." },
    ],
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "email_template.deleted", entityType: "email_template" },
  },
  membership: {
    nameOnScreen: "Membership",
    table: "practitioner_practice_memberships",
    usedBy: "nothing",
    nothingReason: "A membership is not blocked today. Future appointments and appointment types that name this membership are not a block. Ben has not been asked.",
    notBlocking: [
      { link: "practitioner_availability_blocks.membership_id", reason: "Hours go with the membership. They do not block." },
      { link: "appointments.membership_id", reason: "Appointments that name this membership are not blocked today. Ben has not been asked." },
      { link: "appointment_types.membership_id", reason: "Appointment types that name this membership are not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: ["hours"],
    audit: { eventType: "membership.deleted", entityType: "membership" },
  },
  emergency_contact: {
    nameOnScreen: "emergency contact",
    table: "client_emergency_contacts",
    usedBy: "nothing",
    nothingReason: "An emergency contact is not used by another record.",
    notBlocking: [],
    remove: "erased",
    goesWith: [],
    audit: { eventType: "emergency_contact.deleted", entityType: "client_emergency_contact" },
  },
  medical_contact: {
    nameOnScreen: "medical contact",
    table: "client_medical_contacts",
    usedBy: [
      { id: "supervises_medication", links: ["client_event_records.prescriber_professional_id"], wording: () => "Supervises medication. Change Medical supervision first." },
    ],
    notBlocking: [],
    remove: "erased",
    goesWith: [],
    audit: { eventType: "client_medical_contact.deleted", entityType: "client_medical_contact" },
  },
  funding_approval: {
    nameOnScreen: "Funding Approval",
    table: "funding_approvals",
    usedBy: [
      { id: "active_appointments", links: ["appointments.funding_approval_id"], wording: (n) => `Cannot delete: ${usesCount(n, "active appointment", "active appointments")} this approval.` },
    ],
    notBlocking: [
      { link: "funding_approval_report_links.funding_approval_id", reason: "Report links belong to the approval. They do not block hiding it today." },
      { link: "simple_reports.funding_approval_id", reason: "A report that names this approval is not blocked today. Ben has not been asked." },
    ],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "funding_approval.deleted", entityType: "funding_approval" },
  },
  report: {
    nameOnScreen: "Report draft",
    table: "simple_reports",
    usedBy: "nothing",
    nothingReason: "A draft report is not used by another record. A finalised report is blocked by its finished state.",
    finished: {
      wording: "Cannot delete: this report has been finalised. Finalised reports are retained as part of the clinical record.",
    },
    notBlocking: [
      { link: "funding_approval_report_links.simple_report_id", reason: "The approval link is cleared in the same transaction. It does not block." },
      { link: "simple_reports.previous_version_id", reason: "An earlier version of the same report is not a block today." },
    ],
    remove: "erased",
    goesWith: ["funding approval report link"],
    audit: { eventType: "report.deleted", entityType: "simple_report" },
  },
  treatment_plan: {
    nameOnScreen: "Treatment Plan",
    table: "treatment_plans",
    usedBy: "nothing",
    nothingReason: "A treatment plan is a living document. Emailing one blocks nothing. Ben, 24 Dec.",
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
    audit: { eventType: "treatment_plan.deleted", entityType: "treatment_plan" },
  },
  crisis_plan: {
    nameOnScreen: "Crisis Plan",
    table: "crisis_plans",
    usedBy: "nothing",
    nothingReason: "A crisis plan is a living document. Emailing one blocks nothing. Ben, 24 Dec.",
    notBlocking: [],
    remove: "hidden",
    goesWith: [],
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
  return links
}
