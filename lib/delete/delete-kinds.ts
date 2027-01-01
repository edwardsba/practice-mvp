/** Kinds of record a person can delete. What each is called in a sentence, or after "Delete", lives here once. */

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
  "sage_sr_report",
  "treatment_plan",
  "crisis_plan",
] as const

export type DeleteKind = (typeof DELETE_KINDS)[number]

export const DELETE_KIND_LABELS: Record<DeleteKind, string> = {
  client: "client",
  appointment: "appointment",
  session_note: "session note",
  claim: "claim",
  claim_type: "claim type",
  funding_approval_type: "funding approval type",
  appointment_type: "appointment type",
  report_type: "report type",
  professional: "professional",
  organisation: "organisation",
  email_template: "email template",
  membership: "membership",
  emergency_contact: "emergency contact",
  medical_contact: "treating professional",
  funding_approval: "funding approval",
  report: "report",
  sage_sr_report: "report",
  treatment_plan: "treatment plan",
  crisis_plan: "crisis plan",
}
