import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  emptyMedicationSupervision,
  type EventRecord,
  type MedicationSupervisionRecord,
} from "@/lib/client-background/types"
import type { MedicationSupervisionJson } from "@/lib/treatment-plans/types"

/**
 * Medication supervision — central record (`client_backgrounds.medication_json`, Round BR.1).
 *
 * Specific medication entries in History (`event_type = 'medication'`,
 * `prescriber_professional_id`, `prescriber_name`) and the helpers below
 * (`ongoingMedicationEvents`, `medicationSupervisionFromAssignments`) are kept
 * so that listing specific medications can be added later without schema rework.
 * Live screens, the treating professionals list and new treatment plans read the
 * central record (`sanitizeMedicationSupervision` / `medicationSupervisionForTreatmentPlan`).
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Parse and normalise `client_backgrounds.medication_json`. */
export function sanitizeMedicationSupervision(
  value: unknown
): MedicationSupervisionRecord {
  if (!isRecord(value)) return emptyMedicationSupervision()
  const takingMedication =
    value.takingMedication === "yes" || value.takingMedication === "no"
      ? value.takingMedication
      : null
  if (takingMedication !== "yes") {
    return { takingMedication, supervisingProfessionalIds: [] }
  }
  const rawIds = Array.isArray(value.supervisingProfessionalIds)
    ? value.supervisingProfessionalIds
    : []
  const seen = new Set<string>()
  const supervisingProfessionalIds: string[] = []
  for (const item of rawIds) {
    if (typeof item !== "string") continue
    const trimmed = item.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    supervisingProfessionalIds.push(trimmed)
  }
  return { takingMedication, supervisingProfessionalIds }
}

function shortProfessionalName(professional: ProfessionalOption): string {
  return [
    professional.title?.trim(),
    professional.firstName.trim(),
    professional.lastName.trim(),
  ]
    .filter(Boolean)
    .join(" ")
}

function treatmentPlanSupervisorLabel(professional: ProfessionalOption): string {
  const name = shortProfessionalName(professional)
  const profession = professional.professionName?.trim()
  return profession ? `${name} (${profession})` : name
}

/**
 * Summary text for the Medication row in Interview section 4 and Background page.
 * Returns null when not recorded (caller renders grey italic "Not recorded").
 * Examples: "Yes · supervised by Dr A", "Yes", "No".
 */
export function formatMedicationSupervisionValue(
  record: MedicationSupervisionRecord | null | undefined,
  professionals: readonly ProfessionalOption[]
): string | null {
  if (!record || record.takingMedication == null) return null
  if (record.takingMedication === "no") return "No"
  const byId = new Map(
    professionals.map((row) => [row.professionalId, row] as const)
  )
  const names: string[] = []
  const seen = new Set<string>()
  for (const id of record.supervisingProfessionalIds) {
    const pro = byId.get(id)
    if (!pro) continue
    const label = shortProfessionalName(pro)
    if (!label || seen.has(label)) continue
    seen.add(label)
    names.push(label)
  }
  if (names.length === 0) return "Yes"
  return `Yes · supervised by ${names.join(", ")}`
}

/**
 * Pre-fill a new treatment plan's `medicationSupervisionJson` from the central
 * record: supervised true with the supervisors' names when Yes and someone is chosen.
 */
export function medicationSupervisionForTreatmentPlan(
  record: MedicationSupervisionRecord | null | undefined,
  professionals: readonly ProfessionalOption[]
): MedicationSupervisionJson {
  if (!record || record.takingMedication !== "yes") {
    return { supervised: false, supervisorName: null }
  }
  if (record.supervisingProfessionalIds.length === 0) {
    return { supervised: false, supervisorName: null }
  }
  const byId = new Map(
    professionals.map((row) => [row.professionalId, row] as const)
  )
  const names: string[] = []
  const seen = new Set<string>()
  for (const id of record.supervisingProfessionalIds) {
    const pro = byId.get(id)
    if (!pro) continue
    const label = treatmentPlanSupervisorLabel(pro)
    if (!label || seen.has(label)) continue
    seen.add(label)
    names.push(label)
  }
  if (names.length === 0) {
    return { supervised: false, supervisorName: null }
  }
  return { supervised: true, supervisorName: names.join("; ") }
}

/** Format a stored or pre-filled `MedicationSupervisionJson` for display / PDF. */
export function formatTreatmentPlanMedicationLine(
  supervision: MedicationSupervisionJson | null | undefined
): string {
  if (supervision?.supervised && supervision.supervisorName?.trim()) {
    return `Medication supervised: Yes, by ${supervision.supervisorName.trim()}`
  }
  if (supervision?.supervised) {
    return "Medication supervised: Yes"
  }
  return "Medication supervised: No"
}

/** Ongoing medication entries — kept for future specific-medication tracking (see file comment). */
export function ongoingMedicationEvents(events: EventRecord[]): EventRecord[] {
  return events.filter(
    (event) =>
      event.eventType === "medication" &&
      event.about !== "significant_other" &&
      (event.endOngoing || event.resolvedOrOngoing === "ongoing")
  )
}

/** Plan snapshot from ongoing medication entries — kept for future specific-medication tracking. */
export function medicationSupervisionFromAssignments(
  assignments: { professionalId: string | null }[],
  labelFor: (professionalId: string) => string | null
): MedicationSupervisionJson {
  const names = [
    ...new Set(
      assignments
        .map((item) => (item.professionalId ? labelFor(item.professionalId) : null))
        .filter((name): name is string => Boolean(name))
    ),
  ]
  if (names.length === 0) return { supervised: false, supervisorName: null }
  return { supervised: true, supervisorName: names.join("; ") }
}
