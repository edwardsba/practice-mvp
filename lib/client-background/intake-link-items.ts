/**
 * Typed intake items that can be linked in the Background interview (Round IN.2b).
 * Pure.
 */

import { parsePersonListEntry } from "@/lib/assessments/form-lists"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import type { InterviewAnswersJson } from "@/lib/client-background/interview-answers"
import { intakeProfessionalName } from "@/lib/client-background/intake-professional-name"
import { PERSON_NAME_TITLES } from "@/lib/client-background/intake-link-match"

export type IntakeLinkItem = {
  item: string
  fieldKey: string
  section: 2 | 4
  line: string
  /** Display name for matching and UI. */
  name: string
  firstName: string
  lastName: string
  title: string | null
  role: string
  clinic: string
  kind: "professional" | "organisation"
  insurerName?: string
  claimNumber?: string
  decided: boolean
  decision?: "used" | "kept"
  /** False for a link saved before Undo could put the change back. */
  canUndo?: boolean
  /** True when the typed detail already matches what is recorded, and nothing has been decided. */
  alreadyRecorded: boolean
}

function first(answers: FormAnswers, key: string): string {
  const value = answers[key]?.[0]
  return typeof value === "string" ? value.trim() : ""
}

function parts(values: Array<string | undefined>): string {
  return values.map((value) => value?.trim()).filter(Boolean).join(" · ")
}

const PROFESSIONAL_LIST_FIELDS = [
  "firstName",
  "lastName",
  "role",
  "organisation",
] as const

function listEntries(answers: FormAnswers, key: string) {
  return (answers[key] ?? [])
    .map((raw) => {
      let parsed: Record<string, unknown> | null = null
      try {
        const value = JSON.parse(raw) as unknown
        if (value && typeof value === "object" && !Array.isArray(value)) {
          parsed = value as Record<string, unknown>
        }
      } catch {
        parsed = null
      }
      const entry = parsePersonListEntry(raw, {
        fields: [...PROFESSIONAL_LIST_FIELDS],
      })
      if (!entry) return null
      const hasSeparateLast = parsed != null && "lastName" in parsed
      const name = intakeProfessionalName({
        firstName: entry.firstName,
        lastName: hasSeparateLast ? (entry.lastName ?? "") : undefined,
      })
      if (!name.display) return null
      return { entry, name }
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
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

/** Case-insensitive, collapsed spaces, leading titles removed, punctuation ignored. */
export function normaliseHeldName(value: string): string {
  const tokens = value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
  while (tokens.length > 0 && PERSON_NAME_TITLES.has(tokens[0]!)) tokens.shift()
  return tokens.join(" ")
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

function gpNameFromAnswers(answers: FormAnswers) {
  const hasNew =
    answers.in_gp_first_name != null || answers.in_gp_last_name != null
  if (hasNew) {
    return intakeProfessionalName({
      firstName: first(answers, "in_gp_first_name"),
      lastName:
        answers.in_gp_last_name != null
          ? first(answers, "in_gp_last_name")
          : "",
    })
  }
  const legacy = first(answers, "in_gp_name")
  if (!legacy) return null
  return intakeProfessionalName({ firstName: legacy })
}

export function intakeLinkItems(
  assessmentInstanceId: string,
  answers: FormAnswers,
  decisions: InterviewAnswersJson["clientDecisions"],
  held?: IntakeHeldDetails
): IntakeLinkItem[] {
  const items: IntakeLinkItem[] = []

  if (first(answers, "in_has_gp") === "yes") {
    const gp = gpNameFromAnswers(answers)
    if (gp?.display) {
      const clinic = first(answers, "in_gp_clinic")
      items.push({
        item: "gp",
        fieldKey: intakeLinkFieldKey(assessmentInstanceId, "gp"),
        section: 4,
        line: `GP: ${parts([gp.display, clinic])}`,
        name: gp.display,
        firstName: gp.firstName,
        lastName: gp.lastName,
        title: gp.title,
        role: "GP",
        clinic,
        kind: "professional",
        decided: false,
        alreadyRecorded: false,
      })
    }
  }

  listEntries(answers, "in_prescribers").forEach(({ entry, name }, index) => {
    items.push({
      item: `prescriber.${index}`,
      fieldKey: intakeLinkFieldKey(assessmentInstanceId, `prescriber.${index}`),
      section: 4,
      line: `Prescriber: ${parts([name.display, entry.role, entry.organisation])}`,
      name: name.display,
      firstName: name.firstName,
      lastName: name.lastName,
      title: name.title,
      role: entry.role?.trim() || "Prescriber",
      clinic: entry.organisation ?? "",
      kind: "professional",
      decided: false,
      alreadyRecorded: false,
    })
  })

  listEntries(answers, "in_other_professionals").forEach(({ entry, name }, index) => {
    items.push({
      item: `professional.${index}`,
      fieldKey: intakeLinkFieldKey(
        assessmentInstanceId,
        `professional.${index}`
      ),
      section: 4,
      line: `Professional: ${parts([name.display, entry.role, entry.organisation])}`,
      name: name.display,
      firstName: name.firstName,
      lastName: name.lastName,
      title: name.title,
      role: entry.role?.trim() || "Professional",
      clinic: entry.organisation ?? "",
      kind: "professional",
      decided: false,
      alreadyRecorded: false,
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
      firstName: "",
      lastName: "",
      title: null,
      role: "Insurer",
      clinic: insurer,
      kind: "organisation",
      insurerName: insurer,
      claimNumber,
      decided: false,
      alreadyRecorded: false,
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
      firstName: "",
      lastName: "",
      title: null,
      role: "Health fund",
      clinic: fund,
      kind: "organisation",
      decided: false,
      alreadyRecorded: false,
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
      firstName: "",
      lastName: "",
      title: null,
      role: "Plan manager",
      clinic: manager,
      kind: "organisation",
      decided: false,
      alreadyRecorded: false,
    })
  }

  return items.map((item) => {
    const decision = decisions[item.fieldKey]
    const alreadyRecorded = Boolean(held && isAlreadyHeld(item, held) && !decision)
    return {
      ...item,
      decided: Boolean(decision),
      decision: decision?.choice,
      alreadyRecorded,
    }
  })
}

/** Words and state for one intake Link line. */
export function intakeLinkLineView(item: IntakeLinkItem): {
  state: "waiting" | "matches" | "settled"
  text: string
} {
  if (item.decision === "used") {
    return { state: "settled", text: `${item.line} · Added` }
  }
  if (item.decision === "kept") {
    return { state: "settled", text: `${item.line} · Not added` }
  }
  if (item.alreadyRecorded) {
    return { state: "matches", text: `${item.line} · Already recorded` }
  }
  return { state: "waiting", text: `${item.line} · new from the client` }
}

/** Waiting link lines only. Already recorded, linked and not added do not count. */
export function intakeLinkWaitingCount(
  items: readonly IntakeLinkItem[],
  section: 2 | 4
): number {
  return items.filter(
    (item) => item.section === section && !item.decided && !item.alreadyRecorded
  ).length
}
