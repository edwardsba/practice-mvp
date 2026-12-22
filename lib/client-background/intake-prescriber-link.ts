/**
 * Linking an intake prescriber to the one prescribing doctor (MD.1).
 * Pure — the server action and the selftest share this.
 */

export type IntakePrescriberLinkPlan =
  | { status: "set"; supervisingProfessionalId: string }
  | { status: "unchanged"; supervisingProfessionalId: string }
  | { status: "needs-confirm"; supervisingProfessionalId: string }

/**
 * Decide whether linking `nextId` can set the prescribing doctor,
 * must leave the same doctor in place, or must ask first.
 */
export function planIntakePrescriberLink(
  currentId: string | null | undefined,
  nextId: string,
  replaceConfirmed: boolean
): IntakePrescriberLinkPlan {
  const current = currentId?.trim() || null
  if (!current) {
    return { status: "set", supervisingProfessionalId: nextId }
  }
  if (current === nextId) {
    return { status: "unchanged", supervisingProfessionalId: current }
  }
  if (!replaceConfirmed) {
    return { status: "needs-confirm", supervisingProfessionalId: current }
  }
  return { status: "set", supervisingProfessionalId: nextId }
}

/** ConfirmDialog copy for replacing the prescribing doctor (PN-5). */
export function replacePrescribingDoctorCopy(
  currentName: string,
  nextName: string
): { title: string; description: string; confirmLabel: string } {
  const current = currentName.trim() || "The prescribing doctor"
  const next = nextName.trim() || "The new doctor"
  return {
    title: "Replace the prescribing doctor?",
    description: `${current} is recorded now. ${next} will replace them. ${current} stays in the client's professionals.`,
    confirmLabel: "Replace",
  }
}
