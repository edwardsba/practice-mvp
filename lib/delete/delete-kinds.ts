/** Kinds of record a person can delete. Labels are what the Delete button says. */

export const DELETE_KINDS = [
  "client",
  "appointment",
  "session_note",
  "claim",
  "claim_type",
  "funding_approval_type",
  "appointment_type",
  "report_type",
  "professional",
  "organisation",
  "email_template",
  "membership",
  "emergency_contact",
  "medical_contact",
  "funding_approval",
  "report",
  "treatment_plan",
  "crisis_plan",
] as const

export type DeleteKind = (typeof DELETE_KINDS)[number]

export const DELETE_KIND_LABELS: Record<DeleteKind, string> = {
  client: "Client",
  appointment: "Appointment",
  session_note: "Session note",
  claim: "Claim",
  claim_type: "Claim Type",
  funding_approval_type: "Funding Approval Type",
  appointment_type: "Appointment Type",
  report_type: "Report Type",
  professional: "Professional",
  organisation: "Organisation",
  email_template: "Email Template",
  membership: "Membership",
  emergency_contact: "emergency contact",
  medical_contact: "medical contact",
  funding_approval: "Funding Approval",
  report: "Report draft",
  treatment_plan: "Treatment Plan",
  crisis_plan: "Crisis Plan",
}
