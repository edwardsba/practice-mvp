/**
 * The one-line summaries on Client details (PG-14), apart from Background's, which are
 * `backgroundPartSummaries`. Pure: no database, no DOM.
 */

import type { FirstAndLatestScore } from "@/lib/assessments/load"
import { formatDate } from "@/lib/dates/format"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { QuickViewLine } from "@/lib/funding/claims-page"
import { NOT_RECORDED } from "@/lib/ui/empty-words"

/** The parts that are there, or "Not recorded" when none are. */
function line(...parts: (string | null | undefined)[]): string {
  return parts.map((part) => part?.trim()).filter(Boolean).join(" · ") || NOT_RECORDED
}

export function contactLine(contact: { phone: string | null; email: string | null }): string {
  return line(formatAustralianPhone(contact.phone), contact.email)
}

/** Names and who they are to the client, never why they see anyone. */
export function peopleLine(
  emergencyContacts: readonly { name: string; role: string | null }[],
  mainGp: string | null
): string {
  return line(
    emergencyContacts
      .map((contact) => (contact.role?.trim() ? `${contact.name.trim()} (${contact.role.trim()})` : contact.name.trim()))
      .join(", "),
    // The name alone: "Dr Robin Sample · GP" would say GP twice.
    mainGp ? `GP ${mainGp.split(" · ")[0]}` : null
  )
}

export function fundingLine(funding: readonly QuickViewLine[], agreement: "needed" | "accepted" | null): string {
  const waiting = funding.filter((item) => item.kind === "unattached_referral").length
  const claims = funding.flatMap((item) => ("claimId" in item ? [item.title] : []))
  if (waiting > 0) claims.push(waiting === 1 ? "1 referral with no claim yet" : `${waiting} referrals with no claim yet`)
  return [
    claims.join(", ") || "No funding",
    agreement === "accepted" ? "Agreement accepted" : agreement === "needed" ? "Agreement not accepted yet" : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

export function treatmentPlanLine(
  plan: { diagnosis: string | null; therapeuticTarget: string | null; versionNumber: number } | null,
  hasDraft: boolean
): string {
  if (!plan) return hasDraft ? "Draft, not finalised" : "None yet"
  const words = [plan.diagnosis, plan.therapeuticTarget].map((part) => part?.trim()).filter(Boolean)
  return words.join(" · ") || `Version ${plan.versionNumber}`
}

/** "PHQ-9 18 → 9 · GAD-7 12". */
export function progressLine(scores: readonly FirstAndLatestScore[]): string {
  return (
    scores
      .map((item) => `${item.name} ${item.first === null ? "" : `${item.first} → `}${item.latest}`)
      .join(" · ") || "No scores yet"
  )
}

export function riskLine(
  asq: { assessmentDate: Date | string; severity: string | null; score: string | number | null } | null,
  plan: { versionNumber: number; dateOfPlan: string } | null,
  hasDraft: boolean
): string {
  const result = asq?.severity?.trim() || (asq?.score != null ? String(asq.score) : "")
  return [
    asq ? ["ASQ", result, formatDate(asq.assessmentDate)].filter(Boolean).join(", ") : "No ASQ yet",
    plan ? `Crisis plan, ${formatDate(plan.dateOfPlan)}` : hasDraft ? "Crisis plan is a draft" : "No crisis plan",
  ].join(" · ")
}
