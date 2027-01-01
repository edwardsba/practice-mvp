import "server-only"

import { clientNeedsAgreement } from "@/lib/agreement/load"
import { loadOnboarding } from "@/lib/onboarding/load"

export type FormLeft = "INTAKE" | "AGREEMENT"

/**
 * What one link would ask a client for now, in order. Empty when nothing is left. Open here,
 * the Agreement needed panel and the reminder before an appointment all ask this (CP-15).
 */
export async function loadFormsLeft(clientId: string, practiceId: string): Promise<FormLeft[]> {
  const [onboarding, needsAgreement] = await Promise.all([
    loadOnboarding(clientId, practiceId),
    // Also someone who accepted an earlier agreement. The Onboarding card doesn't come back for them.
    clientNeedsAgreement(clientId, practiceId),
  ])
  return [
    ...(onboarding?.codes.includes("INTAKE") ? (["INTAKE"] as const) : []),
    ...(needsAgreement ? (["AGREEMENT"] as const) : []),
  ]
}

/** How an email to the client says it: "please complete …". */
export function formsLeftWords(forms: readonly FormLeft[]): string {
  return forms
    .map((form) => (form === "INTAKE" ? "a short intake form" : "the practice agreement"))
    .join(" and ")
}
