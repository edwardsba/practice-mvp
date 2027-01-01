/**
 * Titles for each record type (PN-2).
 * Kept free of server actions so the selftest can read it without a database.
 */

const NAMES = {
  professional: "professional",
  organisation: "organisation",
  appointment: "appointment",
  client: "client",
  claim: "claim",
  funding_approval: "referral or funding approval",
  approval_type: "funding approval type",
  practice: "practice details",
  practitioner: "practitioner profile",
  membership: "practice membership",
  appointment_type: "appointment type",
  report_type: "report type",
  treating_professional: "treating professional",
  emergency_contact: "emergency contact",
} as const

export type RecordTypeId = keyof typeof NAMES

export function recordTypeName(id: RecordTypeId): string {
  return NAMES[id]
}

export function recordTypeTitle(id: RecordTypeId, doing: "Add" | "Edit"): string {
  return `${doing} ${NAMES[id]}`
}

export function recordTypeIds(): RecordTypeId[] {
  return Object.keys(NAMES) as RecordTypeId[]
}
