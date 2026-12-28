import { formatDate } from "@/lib/dates/format"
export type EmergencyContactSummaryInput = {
  name: string
  role: string | null
  phone: string | null
  email: string | null
}

/**
 * Emergency details lines: every contact, one per line.
 * Format: Name (role) · phone · email — omit any missing part.
 */
export function formatEmergencyContactSummary(
  contacts: EmergencyContactSummaryInput[]
): string {
  if (contacts.length === 0) return "None recorded"

  return contacts.map(formatOneEmergencyContact).join("\n")
}

function formatOneEmergencyContact(
  contact: EmergencyContactSummaryInput
): string {
  const parts: string[] = []
  const namePart = contact.role?.trim()
    ? `${contact.name} (${contact.role.trim()})`
    : contact.name
  parts.push(namePart)
  if (contact.phone?.trim()) parts.push(contact.phone.trim())
  if (contact.email?.trim()) parts.push(contact.email.trim())
  return parts.join(" · ")
}

export function formatCrisisPlanSummary(plan: {
  versionNumber: number
  dateOfPlan: string
} | null): string {
  if (!plan) return "No crisis plan"
  const date = formatDate(plan.dateOfPlan)
  return `v${plan.versionNumber} · ${date}`
}

