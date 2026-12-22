import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  emptyMedicationSupervision,
  type EventRecord,
  type MedicationSupervisionRecord,
} from "@/lib/client-background/types"
import type { MedicationSupervisionJson } from "@/lib/treatment-plans/types"

/**
 * Medication — central record (`client_backgrounds.medication_json`, Round BR.1, MD.1).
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

function trimmedId(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function uniqueTrimmedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const ids: string[] = []
  for (const item of raw) {
    const trimmed = trimmedId(item)
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    ids.push(trimmed)
  }
  return ids
}

/**
 * Parse and normalise `client_backgrounds.medication_json`.
 * Accepts the old list (`supervisingProfessionalIds`) as well as the one id.
 * More than one old id keeps the first that is still one of the client's
 * professionals when that list is given; otherwise the first id. Never fails.
 */
export function sanitizeMedicationSupervision(
  value: unknown,
  clientProfessionalIds?: readonly string[] | null
): MedicationSupervisionRecord {
  if (!isRecord(value)) return emptyMedicationSupervision()
  const takingMedication =
    value.takingMedication === "yes" || value.takingMedication === "no"
      ? value.takingMedication
      : null
  if (takingMedication !== "yes") {
    return { takingMedication, supervisingProfessionalId: null }
  }

  if ("supervisingProfessionalId" in value) {
    return {
      takingMedication,
      supervisingProfessionalId: trimmedId(value.supervisingProfessionalId),
    }
  }

  const ids = uniqueTrimmedIds(value.supervisingProfessionalIds)
  if (ids.length === 0) {
    return { takingMedication, supervisingProfessionalId: null }
  }
  if (ids.length === 1) {
    return { takingMedication, supervisingProfessionalId: ids[0] ?? null }
  }
  if (clientProfessionalIds) {
    const allowed = new Set(clientProfessionalIds)
    const kept = ids.find((id) => allowed.has(id)) ?? null
    return { takingMedication, supervisingProfessionalId: kept }
  }
  return { takingMedication, supervisingProfessionalId: ids[0] ?? null }
}

/** JSON written by this round: the new key only. */
export function medicationSupervisionToJson(
  record: MedicationSupervisionRecord
): MedicationSupervisionRecord {
  return sanitizeMedicationSupervision(record)
}

/** The one prescribing doctor as a zero-or-one id list, for loaders that take ids. */
export function prescribingProfessionalIds(
  record: MedicationSupervisionRecord | null | undefined
): string[] {
  const id = record?.supervisingProfessionalId?.trim()
  return id ? [id] : []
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
 * Examples: "Yes · prescribed by Dr A", "Yes", "No".
 */
export function formatMedicationSupervisionValue(
  record: MedicationSupervisionRecord | null | undefined,
  professionals: readonly ProfessionalOption[]
): string | null {
  if (!record || record.takingMedication == null) return null
  if (record.takingMedication === "no") return "No"
  const id = record.supervisingProfessionalId
  if (!id) return "Yes"
  const professional = professionals.find((row) => row.professionalId === id)
  if (!professional) return "Yes"
  const label = shortProfessionalName(professional)
  if (!label) return "Yes"
  return `Yes · prescribed by ${label}`
}

/**
 * Pre-fill a new treatment plan's `medicationSupervisionJson` from the central
 * record: supervised true with the prescribing doctor's name when Yes and someone is chosen.
 */
export function medicationSupervisionForTreatmentPlan(
  record: MedicationSupervisionRecord | null | undefined,
  professionals: readonly ProfessionalOption[]
): MedicationSupervisionJson {
  if (!record || record.takingMedication !== "yes") {
    return { supervised: false, supervisorName: null }
  }
  const id = record.supervisingProfessionalId
  if (!id) {
    return { supervised: false, supervisorName: null }
  }
  const professional = professionals.find((row) => row.professionalId === id)
  if (!professional) {
    return { supervised: false, supervisorName: null }
  }
  const label = treatmentPlanSupervisorLabel(professional)
  if (!label) {
    return { supervised: false, supervisorName: null }
  }
  return { supervised: true, supervisorName: label }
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
