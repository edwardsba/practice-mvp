/**
 * Typed intake items that can be linked in the Background interview (Round IN.2b).
 * Pure.
 */

import { parsePersonListEntry } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import type { InterviewAnswersJson } from "@/lib/client-background/interview-answers"

export type IntakeLinkItem = {
  item: string
  fieldKey: string
  section: 2 | 4
  line: string
  name: string
  role: string
  clinic: string
  kind: "professional" | "organisation"
  insurerName?: string
  claimNumber?: string
  decided: boolean
  decision?: "used" | "kept"
}

function first(answers: FormAnswers, key: string): string {
  const value = answers[key]?.[0]
  return typeof value === "string" ? value.trim() : ""
}

function parts(values: Array<string | undefined>): string {
  return values.map((value) => value?.trim()).filter(Boolean).join(" · ")
}

function listEntries(answers: FormAnswers, key: string) {
  return (answers[key] ?? [])
    .map((raw) =>
      parsePersonListEntry(raw, { fields: ["firstName", "role", "organisation"] })
    )
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry?.firstName))
}

export function intakeLinkFieldKey(assessmentInstanceId: string, item: string): string {
  return `intake.${assessmentInstanceId}.${item}`
}

export type IntakeHeldDetails = {
  mainContact: { name: string; organisation: string | null } | null
  supervisingNames: string[]
  medicalContactNames: string[]
  insurerOrganisationNames: string[]
  planManagerOrganisationName: string | null
}

const HELD_TITLES = new Set(["dr", "mr", "mrs", "ms", "miss", "prof", "professor"])

/** Case-insensitive, collapsed spaces, leading titles removed, punctuation ignored. */
export function normaliseHeldName(value: string): string {
  const parts = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
  while (parts.length > 0 && HELD_TITLES.has(parts[0]!)) parts.shift()
  return parts.join(" ")
}

function sameHeldName(left: string, right: string): boolean {
  return normaliseHeldName(left) === normaliseHeldName(right)
}

export function isAlreadyHeld(item: IntakeLinkItem, held: IntakeHeldDetails): boolean {
  if (item.item === "gp") {
    if (!held.mainContact) return false
    return (
      sameHeldName(item.name, held.mainContact.name) &&
      sameHeldName(item.clinic, held.mainContact.organisation ?? "")
    )
  }
  if (item.item.startsWith("prescriber.")) {
    return held.supervisingNames.some((name) => sameHeldName(item.name, name))
  }
  if (item.item.startsWith("professional.")) {
    return held.medicalContactNames.some((name) => sameHeldName(item.name, name))
  }
  if (item.item === "insurer" || item.item === "health_fund") {
    return held.insurerOrganisationNames.some((name) => sameHeldName(item.name, name))
  }
  if (item.item === "plan_manager") {
    return (
      held.planManagerOrganisationName != null &&
      sameHeldName(item.name, held.planManagerOrganisationName)
    )
  }
  return false
}

export function intakeLinkItems(
  assessmentInstanceId: string,
  answers: FormAnswers,
  decisions: InterviewAnswersJson["clientDecisions"],
  held?: IntakeHeldDetails
): IntakeLinkItem[] {
  const items: IntakeLinkItem[] = []

  const gpName = first(answers, "in_gp_name")
  if (gpName && first(answers, "in_has_gp") === "yes") {
    const clinic = first(answers, "in_gp_clinic")
    items.push({
      item: "gp",
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, "gp"),
      section: 4,
      line: `GP: ${parts([gpName, clinic])}`,
      name: gpName,
      role: "GP",
      clinic,
      kind: "professional",
      decided: false,
    })
  }

  listEntries(answers, "in_prescribers").forEach((entry, index) => {
    const name = entry.firstName ?? ""
    items.push({
      item: `prescriber.${index}`,
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, `prescriber.${index}`),
      section: 4,
      line: `Prescriber: ${parts([name, entry.role, entry.organisation])}`,
      name,
      role: entry.role?.trim() || "Prescriber",
      clinic: entry.organisation ?? "",
      kind: "professional",
      decided: false,
    })
  })

  listEntries(answers, "in_other_professionals").forEach((entry, index) => {
    const name = entry.firstName ?? ""
    items.push({
      item: `professional.${index}`,
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, `professional.${index}`),
      section: 4,
      line: `Professional: ${parts([name, entry.role, entry.organisation])}`,
      name,
      role: entry.role?.trim() || "Professional",
      clinic: entry.organisation ?? "",
      kind: "professional",
      decided: false,
    })
  })

  const insurer = first(answers, "in_claim_insurer")
  if (insurer) {
    const claimNumber = first(answers, "in_claim_number")
    items.push({
      item: "insurer",
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, "insurer"),
      section: 2,
      line: `Insurance claim: ${parts([insurer, claimNumber])}`,
      name: insurer,
      role: "Insurer",
      clinic: insurer,
      kind: "organisation",
      insurerName: insurer,
      claimNumber,
      decided: false,
    })
  }

  const fund = first(answers, "in_health_fund")
  if (fund) {
    items.push({
      item: "health_fund",
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, "health_fund"),
      section: 2,
      line: `Private health insurance: ${fund}`,
      name: fund,
      role: "Health fund",
      clinic: fund,
      kind: "organisation",
      decided: false,
    })
  }

  const manager = first(answers, "in_plan_manager")
  if (manager) {
    items.push({
      item: "plan_manager",
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, "plan_manager"),
      section: 2,
      line: `NDIS plan manager: ${manager}`,
      name: manager,
      role: "Plan manager",
      clinic: manager,
      kind: "organisation",
      decided: false,
    })
  }

  return items
    .filter((item) => !(held && isAlreadyHeld(item, held)))
    .map((item) => {
      const decision = decisions[item.fieldKey]
      return {
        ...item,
        decided: Boolean(decision),
        decision: decision?.choice,
      }
    })
}
