/**
 * The one list of what the audit log records (PV-6, PV-12): each event, and
 * the kind of record it may name. A new event is added here first. Names say
 * who did what to which record, never what was in it.
 */
export const AUDIT_EVENTS = {
  // Clients
  "client.created": ["client"],
  "client.updated": ["client"],
  "client.status_changed": ["client"],
  "client.deleted": ["client"],
  "client_record.updated_from_intake": ["client"],
  "emergency_contact.created": ["client_emergency_contact"],
  "emergency_contact.updated": ["client_emergency_contact"],
  "emergency_contact.deleted": ["client_emergency_contact"],
  "client_medical_contact.created": ["client_medical_contact"],
  // "client" when undoing a link changes which of the client's professionals is main.
  "client_medical_contact.updated": ["client_medical_contact", "client"],
  "client_medical_contact.deleted": ["client_medical_contact"],

  // Background
  "client_background.viewed": ["client"],
  "client_background.created": ["client_background"],
  "client_background.updated": ["client_background", "client"],
  "client_relationship.created": ["client_relationship"],
  "client_relationship.updated": ["client_relationship"],
  "client_relationship.moved": ["client_relationship"],
  "client_relationship.unplaced": ["client_relationship"],
  "client_relationship.deleted": ["client_relationship"],
  "client_relationship_block.created": ["client_relationship_block"],
  "client_relationship_block.updated": ["client_relationship_block"],
  "client_relationship_block.deleted": ["client_relationship_block"],
  "client_event.created": ["client_event"],
  "client_event.updated": ["client_event"],
  "client_event.deleted": ["client_event"],
  "client_history_issue.created": ["client_history_issue"],
  "client_history_issue.updated": ["client_history_issue"],
  "client_history_issue.deleted": ["client_history_issue"],
  "client_background_interview.started": ["client_background_interview"],
  "client_background_interview.answers_updated": ["client_background_interview"],
  "client_background_interview.screening_updated": ["client_background_interview"],
  "client_background_interview.section_confirmed": ["client_background_interview"],
  "client_background_interview.client_changes_accepted": ["client_background_interview"],
  "client_background_interview.client_answer_used": [
    "client_background_interview",
    "client_history_issue",
    "client_event",
  ],
  "client_background_interview.client_answer_kept": ["client_background_interview"],
  "client_background_interview.completed": ["client_background_interview"],
  "intake_item.linked": ["client_medical_contact", "claim"],
  "intake_item.unlinked": ["client_background_interview"],
  "intake_item.dismissed": ["assessment_instance"],
  "intake_item.dismiss_undone": ["client_background_interview"],

  // Agreement
  "agreement.accepted": ["agreement_acceptance"],
  "agreement.viewed": ["agreement_acceptance"],
  "agreement.pdf_downloaded": ["agreement_acceptance"],

  // Assessments
  "assessment.viewed": ["assessment_instance"],
  "assessment.submitted": ["assessment_instance"],
  "assessment.updated": ["assessment_instance"],
  "assessment_result.viewed": ["assessment_result"],
  "assessment_result.scored": ["assessment_result"],
  "assessment_result.date_corrected": ["assessment_result"],
  "assessment_link.created": ["assessment_access_link"],
  "assessment_link.opened": ["assessment_access_link"],
  "assessment_link.invalid": ["assessment_access_link"],
  // The client filled it in on the practitioner's own device.
  "assessment_link.opened_here": ["assessment_access_link"],
  "battery.created": ["battery_instance", "assessment_access_link"],
  "diagnostic_battery.created": ["diagnostic_battery_instance"],
  "diagnostic_battery.assessment_added": ["diagnostic_battery_instance"],
  "sage_sr.report_imported": ["assessment_instance"],
  "sage_sr.report_merged": ["assessment_instance"],
  "netscid.report_imported": ["assessment_instance"],

  // Session notes, reports and plans
  "session_note.viewed": ["session_note"],
  "session_note.created": ["session_note"],
  // Chosen in the Agreement needed panel, for this note only.
  "session_note.started_without_agreement": ["session_note"],
  "session_note.updated": ["session_note"],
  "session_note.finalised": ["session_note"],
  "session_note.version_created": ["session_note"],
  "session_note.deleted": ["session_note"],
  "session_note.pdf_downloaded": ["session_note"],
  "report.viewed": ["simple_report", "sage_sr_diagnostic_report"],
  "report.created": ["simple_report", "sage_sr_diagnostic_report"],
  "report.updated": ["simple_report", "sage_sr_diagnostic_report"],
  "report.version_created": ["sage_sr_diagnostic_report"],
  "report.finalised": ["simple_report", "sage_sr_diagnostic_report"],
  "report.emailed": ["simple_report", "sage_sr_diagnostic_report"],
  "report.deleted": ["simple_report", "sage_sr_diagnostic_report"],
  "report.pdf_downloaded": ["simple_report", "sage_sr_diagnostic_report"],
  "treatment_plan.viewed": ["treatment_plan"],
  "treatment_plan.created": ["treatment_plan"],
  "treatment_plan.updated": ["treatment_plan"],
  "treatment_plan.finalised": ["treatment_plan"],
  "treatment_plan.emailed": ["treatment_plan"],
  "treatment_plan.deleted": ["treatment_plan"],
  "treatment_plan.pdf_downloaded": ["treatment_plan"],
  "crisis_plan.viewed": ["crisis_plan"],
  "crisis_plan.created": ["crisis_plan"],
  "crisis_plan.updated": ["crisis_plan"],
  "crisis_plan.finalised": ["crisis_plan"],
  "crisis_plan.emailed": ["crisis_plan"],
  "crisis_plan.deleted": ["crisis_plan"],
  "crisis_plan.pdf_downloaded": ["crisis_plan"],
  // "client" only when the email's own copy couldn't be saved.
  "email.sent": ["assessment_access_link", "communication", "client"],
  "email.failed": ["communication", "client"],

  // Appointments
  "appointment.created": ["appointment"],
  "appointment.updated": ["appointment"],
  "appointment.status_changed": ["appointment"],
  "appointment.no_show": ["appointment"],
  "appointment.deleted": ["appointment"],
  "appointment.auto_completed": ["appointment"],
  "appointment.reminder_sent": ["appointment"],
  "appointment.reminder_skipped": ["appointment"],
  "appointment.reminder_failed": ["appointment"],
  "appointment.pre_session_battery_sent": ["appointment"],
  "appointment.pre_session_battery_skipped": ["appointment"],
  "appointment.pre_session_battery_failed": ["appointment"],
  "appointment.post_session_sent": ["appointment"],
  "appointment.post_session_skipped": ["appointment"],
  "appointment.post_session_failed": ["appointment"],

  // Funding
  "claim.created": ["claim"],
  "claim.updated": ["claim"],
  "claim.deleted": ["claim"],
  "funding_approval.created": ["funding_approval"],
  "funding_approval.updated": ["funding_approval"],
  "funding_approval.deleted": ["funding_approval"],

  // Contacts
  "professional.created": ["professional"],
  "professional.updated": ["professional"],
  "professional.deleted": ["professional"],
  "organisation.created": ["organisation"],
  "organisation.updated": ["organisation"],
  "organisation.deleted": ["organisation"],

  // Settings
  "practice.created": ["practice"],
  "practice.updated": ["practice"],
  "practitioner.updated": ["practitioner"],
  "practitioner.signature_updated": ["practitioner"],
  "membership.created": ["membership"],
  "membership.updated": ["membership"],
  "membership.hours_updated": ["membership"],
  "membership.deleted": ["membership"],
  "appointment_type.created": ["appointment_type"],
  "appointment_type.updated": ["appointment_type"],
  "appointment_type.deleted": ["appointment_type"],
  "claim_type.created": ["claim_type"],
  "claim_type.updated": ["claim_type"],
  "claim_type.deleted": ["claim_type"],
  "funding_approval_type.created": ["funding_approval_type"],
  "funding_approval_type.updated": ["funding_approval_type"],
  "funding_approval_type.deleted": ["funding_approval_type"],
  "report_type.created": ["report_type"],
  "report_type.updated": ["report_type"],
  "report_type.deleted": ["report_type"],
  "profession.created": ["profession"],
  "profession.updated": ["profession"],
  "email_template.created": ["email_template"],
  "email_template.updated": ["email_template"],
  "email_template.deleted": ["email_template"],
} as const satisfies Record<string, readonly string[]>

export type AuditEventType = keyof typeof AUDIT_EVENTS
export type AuditEntityType<E extends AuditEventType = AuditEventType> =
  (typeof AUDIT_EVENTS)[E][number]

/** An event with a kind of record it may name. */
export type AuditEventKind = {
  [E in AuditEventType]: { eventType: E; entityType: AuditEntityType<E> }
}[AuditEventType]

export type AuditViewKind = Extract<AuditEventKind, { eventType: `${string}.viewed` }>
export type AuditDownloadKind = Extract<
  AuditEventKind,
  { eventType: `${string}.pdf_downloaded` }
>

/**
 * The only extra facts an event may carry. Never answers, notes or scores.
 * `previous` keeps a contact or claim detail the intake replaced (AT-16).
 */
export type AuditDetails = {
  reason?: string
  error?: string
  deletionReason?: string
  restoredVersionId?: string
  versionNumber?: number
  assessmentResultId?: string
  oldDate?: string | null
  newDate?: string | null
  contactId?: unknown
  claimId?: string
  medicalContactId?: string
  issueId?: string
  field?: string
  previous?: unknown
}

/** A view, or an autosave, of the same record by the same person counts once in this time. */
export const AUDIT_ONCE_MINUTES = 30

const EMAIL_ADDRESS = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+/g

/** A mail service can repeat the address in its error. It is taken out here. */
export function auditDetailsToStore(details: AuditDetails | undefined): AuditDetails | null {
  if (!details || Object.keys(details).length === 0) return null
  return details.error
    ? { ...details, error: details.error.replace(EMAIL_ADDRESS, "[email]") }
    : details
}
