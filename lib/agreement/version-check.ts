/**
 * Whether the posted agreementVersionId matches the practice's current version.
 * Pure — used by submit and selftests (CP-12).
 */
export function agreementVersionMatchesCurrent(
  postedVersionId: unknown,
  currentVersionId: string | null | undefined
): { ok: true } | { ok: false; reload: true } {
  if (typeof postedVersionId !== "string" || !postedVersionId.trim()) {
    return { ok: false, reload: true }
  }
  if (!currentVersionId || postedVersionId.trim() !== currentVersionId) {
    return { ok: false, reload: true }
  }
  return { ok: true }
}
