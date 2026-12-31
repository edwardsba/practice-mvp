/**
 * Where each practitioner assessment opens from the Start page.
 * All assessments that canCompleteInSharedForm use the shared practitioner form.
 */

export type SharedFormDefinitionGate = {
  assessmentCode: string
  clientCompletable: boolean
  practitionerCompletable: boolean
  isActive: boolean
  hasActiveElements: boolean
}

/**
 * True when the shared practitioner form (new/edit + save) may complete this
 * definition: practitioner-only instruments (LRAMP, ASQ, mse), and active
 * client questionnaires that are also practitioner-completable with elements.
 * An assessment with each client's own questions (BTP) counts theirs.
 */
export function canCompleteInSharedForm(
  def: SharedFormDefinitionGate
): boolean {
  if (!def.isActive) return false
  if (!def.hasActiveElements) return false
  return def.practitionerCompletable
}

export function buildPractitionerStartHref(params: {
  clientId: string
  assessmentCode: string
  sessionNoteId: string | null
  /** The note isn't saved yet: saving the assessment creates it (DP-12). */
  newNote?: { appointmentId: string | null }
}): string {
  const { clientId, assessmentCode, sessionNoteId, newNote } = params
  const query = new URLSearchParams()
  if (sessionNoteId) query.set("session_note_id", sessionNoteId)
  if (sessionNoteId && newNote) {
    query.set("new_note", "1")
    if (newNote.appointmentId) query.set("appointment_id", newNote.appointmentId)
  }
  const qs = query.toString()
  const path = `/clients/${clientId}/assessments/new/${encodeURIComponent(assessmentCode)}`
  return qs ? `${path}?${qs}` : path
}

export function buildPractitionerEditHref(params: {
  clientId: string
  instanceId: string
}): string {
  return `/clients/${params.clientId}/assessments/edit/${params.instanceId}`
}
