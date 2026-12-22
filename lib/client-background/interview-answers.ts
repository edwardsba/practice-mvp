/**
 * Background interview answers_json — per-item Yes/No/N/A (and variants)
 * belonging to one interview date. Clinical facts stay on living tables;
 * this JSON records what was checked on the interview.
 */

import { itemStatus, type SectionStatus, type StatusItem } from "@/lib/section-status"
import type { HistoryQuestionKey } from "@/lib/client-background/interview-history"
import {
  HISTORY_QUESTION_GROUPS,
  HISTORY_QUESTIONS,
} from "@/lib/client-background/interview-history"
import type { BlockAnswer, RelationshipBlockAnswers } from "@/lib/client-background/types"
import type { ScreeningAnswer, ScreeningAnswers } from "@/lib/client-background/interview-history"

export const INTERVIEW_ANSWER_VALUES = [
  "yes",
  "no",
  "not_applicable",
  "confirmed",
  "lives_with_others",
  "lives_alone",
] as const
export type InterviewAnswerValue = (typeof INTERVIEW_ANSWER_VALUES)[number]

export type InterviewItemAnswer = {
  value: InterviewAnswerValue
  confirmed: boolean
}

/** Per-section sign-off in answers_json (Round AQ). Keys are stored section numbers. */
export type InterviewSectionConfirm = {
  confirmed: true
  confirmedAt: string
  /** STRESSORS assessment_result_id created by section 15 in this interview (Round ST.2). */
  stressorsResultId?: string
}

/**
 * What Link or a history tick changed, and what was there before.
 * Record ids and simple values only. Never names.
 */
export type ClientDecisionRestore =
  | {
      kind: "prescriber"
      previousProfessionalId: string | null
      previousTakingMedication: "yes" | "no" | null
      createdContact: boolean
      linkedProfessionalId: string
      medicalContactId: string
    }
  | {
      kind: "gp"
      previousMainProfessionalId: string | null
      createdContact: boolean
      contactCreatedByLink: boolean
      linkedProfessionalId: string
      medicalContactId: string
    }
  | {
      kind: "professional"
      createdContact: boolean
      contactCreatedByLink: boolean
      linkedProfessionalId: string
      medicalContactId: string
    }
  | {
      kind: "claim"
      createdClaimId: string
      written: {
        claimTypeId: string
        insuranceOrganisationId: string | null
        insuranceReferenceNumber: string | null
        startDate: string | null
        endDate: string | null
        planManagement: string | null
      }
    }
  | {
      kind: "plan_manager"
      claimId: string
      previousPlanManagerId: string | null
      linkedOrganisationId: string
    }
  | { kind: "history_entry"; createdIssueId: string }

/** Self-report Use client's / Keep / tick / cross decisions (Round AR / AZ.2). */
export type InterviewClientDecision = {
  choice: "used" | "kept"
  at: string
  /** Record id created or linked. Optional on older decisions and on answers that saved no record. */
  recordId?: string
  /** What to put back. Missing on a link saved before MD.1.3. */
  restore?: ClientDecisionRestore
}

export type InterviewAnswersJson = {
  version: 1
  items: Record<string, InterviewItemAnswer>
  /** Section confirmations — missing key means not confirmed. */
  sections: Record<string, InterviewSectionConfirm>
  /** Per fine-grained self-report field key (e.g. identity.pronouns). */
  clientDecisions: Record<string, InterviewClientDecision>
}

/** Yes/No/N/A, Yes/No (FM-9), and Yes/N/A items keep their own answer controls. */
export function isQuestionKind(kind: InterviewAnswerKind): boolean {
  return kind === "yna" || kind === "ya" || kind === "yn"
}

/**
 * Details / presence items have no answer buttons — Confirm section signs them off.
 * `cna` → confirmed | not_applicable; `presence` → yes | not_applicable (from data).
 */
export function isDetailsKind(kind: InterviewAnswerKind): boolean {
  return kind === "cna" || kind === "presence"
}

/** `yn` = Yes / No only (FM-9); `yna` keeps Not applicable for sections 5/6/9. */
export type InterviewAnswerKind = "yna" | "yn" | "cna" | "ya" | "living" | "presence"

export type InterviewPartId = "intake" | "background" | "history"

export const INTERVIEW_PARTS: readonly { id: InterviewPartId; label: string }[] = [
  { id: "intake", label: "From the intake" },
  { id: "background", label: "Background" },
  { id: "history", label: "Stressors and history" },
]

export type InterviewSectionDef = {
  number: number
  part: InterviewPartId
  id: string
  title: string
  /** Sections that show "Nothing to record" (only section 12 until BR.3). */
  nothingToRecord: boolean
  items: InterviewItemDef[]
}

export type InterviewItemDef = {
  key: string
  label: string
  kind: InterviewAnswerKind
}

const CLIENT_HISTORY_KEYS = HISTORY_QUESTION_GROUPS[0].keys
const FAMILY_HISTORY_KEYS = HISTORY_QUESTION_GROUPS[1].keys

function numberedHistoryItems(
  prefix: "s8" | "s9",
  keys: readonly HistoryQuestionKey[],
  kind: InterviewAnswerKind
): InterviewItemDef[] {
  return keys.map((key, index) => ({
    key: `${prefix}_${key}`,
    label: `${index + 1}. ${HISTORY_QUESTIONS[key].label}`,
    kind,
  }))
}

/** Allowed answer values for each item kind — single source of truth for save + sanitize. */
export function allowedValuesForKind(kind: InterviewAnswerKind): readonly InterviewAnswerValue[] {
  if (kind === "yna") return ["yes", "no", "not_applicable"]
  if (kind === "yn") return ["yes", "no"]
  if (kind === "cna") return ["confirmed", "not_applicable"]
  if (kind === "ya" || kind === "presence") return ["yes", "not_applicable"]
  return ["lives_with_others", "lives_alone"]
}

/**
 * Values accepted when reading stored answers for a kind. Presence items may still
 * hold a legacy "no" from when they were yna questions (Round AR.1).
 */
export function readableValuesForKind(kind: InterviewAnswerKind): readonly InterviewAnswerValue[] {
  if (kind === "presence") return ["yes", "no", "not_applicable"]
  // Section 8 may still hold legacy not_applicable from before FM-9; treat as readable then clear.
  if (kind === "yn") return ["yes", "no", "not_applicable"]
  return allowedValuesForKind(kind)
}

export function isValueAllowedForKind(
  kind: InterviewAnswerKind,
  value: unknown
): value is InterviewAnswerValue {
  return (allowedValuesForKind(kind) as readonly string[]).includes(value as string)
}

export const INTERVIEW_SECTIONS: InterviewSectionDef[] = [
  {
    number: 1,
    part: "intake",
    id: "contact",
    title: "Contact details",
    nothingToRecord: false,
    items: [
      { key: "s1_name", label: "Name", kind: "cna" },
      { key: "s1_preferred_name", label: "Preferred name", kind: "cna" },
      { key: "s1_dob", label: "Date of birth", kind: "cna" },
      { key: "s1_phone", label: "Phone", kind: "cna" },
      { key: "s1_email", label: "Email", kind: "cna" },
      { key: "s1_address", label: "Address", kind: "cna" },
      { key: "s1_comms", label: "Communication preferences", kind: "cna" },
    ],
  },
  {
    number: 2,
    part: "intake",
    id: "funding",
    title: "Funding",
    nothingToRecord: false,
    items: [
      { key: "s2_medicare", label: "Medicare", kind: "presence" },
      { key: "s2_ndis", label: "NDIS", kind: "presence" },
      { key: "s2_insurance", label: "Insurance or WorkCover", kind: "presence" },
    ],
  },
  {
    number: 3,
    part: "intake",
    id: "emergency-contacts",
    title: "Emergency contacts",
    nothingToRecord: false,
    items: [
      { key: "s4_emergency", label: "Emergency contact", kind: "presence" },
    ],
  },
  {
    number: 4,
    part: "intake",
    id: "treating-professionals",
    title: "Treating professionals and medical supervision",
    nothingToRecord: false,
    items: [
      { key: "s4_gp", label: "GP", kind: "presence" },
      { key: "s4_other_professionals", label: "Other treating professionals", kind: "presence" },
      { key: "s4_medication", label: "Medication", kind: "cna" },
    ],
  },
  {
    number: 5,
    part: "background",
    id: "gender-sexuality",
    title: "Gender and sexuality",
    nothingToRecord: false,
    items: [
      { key: "s3_identity", label: "Gender and sexuality", kind: "cna" },
    ],
  },
  {
    number: 6,
    part: "background",
    id: "ethnicity-religion",
    title: "Ethnicity and religion",
    nothingToRecord: false,
    items: [
      { key: "s6_ethnicity", label: "Ethnicity and religion", kind: "cna" },
    ],
  },
  {
    number: 7,
    part: "background",
    id: "disability",
    title: "Disability",
    nothingToRecord: false,
    items: [
      { key: "s3_disability", label: "Disability or access needs", kind: "presence" },
    ],
  },
  {
    number: 8,
    part: "background",
    id: "education",
    title: "Education",
    nothingToRecord: false,
    items: [
      { key: "s3_education", label: "Education", kind: "cna" },
    ],
  },
  {
    number: 9,
    part: "background",
    id: "occupation-finance",
    title: "Occupation and finance",
    nothingToRecord: false,
    items: [
      { key: "s3_occupation", label: "Occupation", kind: "cna" },
      { key: "s3_financial", label: "Financial hardship", kind: "presence" },
    ],
  },
  {
    number: 10,
    part: "background",
    id: "living-situation",
    title: "Living situation",
    nothingToRecord: false,
    items: [
      { key: "s7_who", label: "Who lives in the home", kind: "cna" },
      { key: "s7_housing_type", label: "Housing type", kind: "cna" },
      { key: "s7_housing_security", label: "Housing security", kind: "cna" },
    ],
  },
  {
    number: 11,
    part: "background",
    id: "intimate",
    title: "Intimate relationships and children",
    nothingToRecord: false,
    // AZ.4 fix: Intimate relationships has no Yes / No questions — status, past relationships
    // and children are three coloured comparison lines.
    items: [],
  },
  {
    number: 12,
    part: "background",
    id: "caregivers",
    title: "Primary caregivers and siblings",
    // BR.3: shared tree pattern — no Yes / No / N/A boxes and no "Nothing to record".
    nothingToRecord: false,
    items: [],
  },
  {
    number: 15,
    part: "history",
    id: "current-stressors",
    title: "Current stressors",
    // Round ST.2: stored number 15 (keeps 13/14 stable); displayed first in Stressors and history (chip 13).
    nothingToRecord: false,
    items: [],
  },
  {
    number: 13,
    part: "history",
    id: "client-history",
    title: "Client history",
    // FM-9: every question is answered on its Yes / No line — no "Nothing to record".
    nothingToRecord: false,
    items: numberedHistoryItems("s8", CLIENT_HISTORY_KEYS, "yn"),
  },
  {
    number: 14,
    part: "history",
    id: "significant-other-history",
    title: HISTORY_QUESTION_GROUPS[1].title,
    // FM-9: every question is answered on its Yes / No line — no "Nothing to record".
    nothingToRecord: false,
    items: numberedHistoryItems("s9", FAMILY_HISTORY_KEYS, "yn"),
  },
]

/** Screen-order 1-based display number (1..15) for a section's stored number. */
export function interviewSectionDisplayNumber(sectionNumber: number): number {
  const index = INTERVIEW_SECTIONS.findIndex((section) => section.number === sectionNumber)
  return index >= 0 ? index + 1 : sectionNumber
}

export function interviewSectionById(id: string): InterviewSectionDef | undefined {
  return INTERVIEW_SECTIONS.find((section) => section.id === id)
}

/** Look up a SectionStatus by section id (`groupLabel`), never by `number - 1` index. */
export function findSectionStatus(
  statuses: readonly SectionStatus[] | undefined,
  sectionId: string
): SectionStatus | undefined {
  return statuses?.find((status) => status.groupLabel === sectionId)
}

export const ALL_INTERVIEW_ITEM_KEYS = INTERVIEW_SECTIONS.flatMap((section) =>
  section.items.map((item) => item.key)
)

const ITEM_BY_KEY = new Map(
  INTERVIEW_SECTIONS.flatMap((section) => section.items.map((item) => [item.key, item] as const))
)

export const S4_EC_PREFIX = "s4_ec:"
export const S4_MC_PREFIX = "s4_mc:"

export function isPerRecordContactKey(key: string): boolean {
  return key.startsWith(S4_EC_PREFIX) || key.startsWith(S4_MC_PREFIX)
}

export function perRecordContactId(key: string): string | null {
  if (key.startsWith(S4_EC_PREFIX)) return key.slice(S4_EC_PREFIX.length) || null
  if (key.startsWith(S4_MC_PREFIX)) return key.slice(S4_MC_PREFIX.length) || null
  return null
}

export function kindForInterviewItemKey(key: string): InterviewAnswerKind | null {
  const def = ITEM_BY_KEY.get(key)
  if (def) return def.kind
  if (isPerRecordContactKey(key) && perRecordContactId(key)) return "cna"
  return null
}

export function interviewItemDef(key: string): InterviewItemDef | undefined {
  const staticDef = ITEM_BY_KEY.get(key)
  if (staticDef) return staticDef
  if (isPerRecordContactKey(key) && perRecordContactId(key)) {
    return { key, label: key, kind: "cna" }
  }
  return undefined
}

export function emptyInterviewAnswers(): InterviewAnswersJson {
  return { version: 1, items: {}, sections: {}, clientDecisions: {} }
}

function sectionKey(sectionNumber: number): string {
  return String(sectionNumber)
}

export function isSectionConfirmed(
  answers: InterviewAnswersJson,
  sectionNumber: number
): boolean {
  return answers.sections[sectionKey(sectionNumber)]?.confirmed === true
}

export function questionItemsInSection(
  section: InterviewSectionDef,
  extraItems: readonly InterviewItemDef[] = []
): InterviewItemDef[] {
  return [...section.items, ...extraItems].filter((item) => isQuestionKind(item.kind))
}

export function detailsItemsInSection(
  section: InterviewSectionDef,
  extraItems: readonly InterviewItemDef[] = []
): InterviewItemDef[] {
  return [...section.items, ...extraItems].filter((item) => isDetailsKind(item.kind))
}

/** "Answer 1 question first" / "Answer N questions first" (Confirm section helper). */
export function answerQuestionsFirstLabel(unanswered: number): string {
  return unanswered === 1 ? "Answer 1 question first" : `Answer ${unanswered} questions first`
}

/** Count of question items in the section that still have no answer. */
export function unansweredQuestionCount(
  section: InterviewSectionDef,
  answers: InterviewAnswersJson,
  extraItems: readonly InterviewItemDef[] = []
): number {
  return questionItemsInSection(section, extraItems).filter((item) => !answers.items[item.key])
    .length
}

/**
 * Confirm a section (FM-11: warn, never block on open items):
 * - sets each details/presence item to confirmed/yes or not_applicable;
 * - leaves unanswered questions untouched and leaves FM-9 (`yn`) items untouched
 *   so yellow warnings stay yellow;
 * - sets sections[n].
 */
export function confirmSectionAnswers(
  answers: InterviewAnswersJson,
  sectionNumber: number,
  detailHasValue: Readonly<Record<string, boolean>>,
  extraItems: readonly InterviewItemDef[] = [],
  confirmedAt: string = new Date().toISOString(),
  sectionMeta?: { stressorsResultId?: string | null }
):
  | { ok: true; answers: InterviewAnswersJson }
  | { ok: false; error: string; unanswered: number } {
  const section = INTERVIEW_SECTIONS.find((item) => item.number === sectionNumber)
  if (!section) return { ok: false, error: "Unknown interview section.", unanswered: 0 }
  const items = { ...answers.items }
  for (const item of [...section.items, ...extraItems]) {
    if (item.kind === "presence") {
      const hasValue = detailHasValue[item.key] === true
      items[item.key] = {
        value: hasValue ? "yes" : "not_applicable",
        confirmed: true,
      }
      continue
    }
    if (item.kind === "cna") {
      const hasValue = detailHasValue[item.key] === true
      items[item.key] = {
        value: hasValue ? "confirmed" : "not_applicable",
        confirmed: true,
      }
      continue
    }
    // FM-9 (`yn`): leave existing unconfirmed answers alone so yellow mismatches stay yellow.
    if (item.kind === "yn") continue
    const existing = items[item.key]
    if (existing) {
      items[item.key] = { value: existing.value, confirmed: true }
    }
  }
  const existingConfirm = answers.sections[sectionKey(sectionNumber)]
  const resolvedStressorsResultId =
    sectionMeta && "stressorsResultId" in sectionMeta
      ? sectionMeta.stressorsResultId?.trim() || undefined
      : existingConfirm?.stressorsResultId
  const nextConfirm: InterviewSectionConfirm = {
    confirmed: true,
    confirmedAt,
    ...(resolvedStressorsResultId ? { stressorsResultId: resolvedStressorsResultId } : {}),
  }
  return {
    ok: true,
    answers: {
      version: 1,
      items,
      sections: {
        ...answers.sections,
        [sectionKey(sectionNumber)]: nextConfirm,
      },
      clientDecisions: answers.clientDecisions,
    },
  }
}

/**
 * Validate an item key + value for save.
 * Unknown keys and values that don't suit the item's kind are refused.
 * Per-record keys `s4_ec:<id>` / `s4_mc:<id>` take Confirmed or Not applicable.
 */
export function validateItemAnswer(
  itemKey: string,
  value: unknown
): { ok: true; value: InterviewAnswerValue } | { ok: false; error: string } {
  const kind = kindForInterviewItemKey(itemKey)
  if (!kind) return { ok: false, error: "Unknown interview item." }
  if (!isValueAllowedForKind(kind, value)) {
    return { ok: false, error: "That answer is not allowed for this item." }
  }
  return { ok: true, value }
}

function readAnswerEntry(
  entry: unknown,
  kind: InterviewAnswerKind
): InterviewItemAnswer | null {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null
  const row = entry as Record<string, unknown>
  if (!(readableValuesForKind(kind) as readonly string[]).includes(row.value as string)) {
    return null
  }
  // FM-9: stored not_applicable on yn items reads as unanswered (asked again).
  if (kind === "yn" && row.value === "not_applicable") return null
  return { value: row.value as InterviewAnswerValue, confirmed: row.confirmed === true }
}

function readSectionConfirm(entry: unknown): InterviewSectionConfirm | null {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null
  const row = entry as Record<string, unknown>
  if (row.confirmed !== true) return null
  if (typeof row.confirmedAt !== "string" || !row.confirmedAt.trim()) return null
  const stressorsResultId =
    typeof row.stressorsResultId === "string" && row.stressorsResultId.trim()
      ? row.stressorsResultId.trim()
      : undefined
  return {
    confirmed: true,
    confirmedAt: row.confirmedAt,
    ...(stressorsResultId ? { stressorsResultId } : {}),
  }
}

export function sanitizeInterviewAnswers(value: unknown): InterviewAnswersJson {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  const itemsRaw =
    raw.items && typeof raw.items === "object" && !Array.isArray(raw.items)
      ? (raw.items as Record<string, unknown>)
      : {}
  const items: Record<string, InterviewItemAnswer> = {}
  for (const key of ALL_INTERVIEW_ITEM_KEYS) {
    const def = ITEM_BY_KEY.get(key)
    if (!def) continue
    const parsed = readAnswerEntry(itemsRaw[key], def.kind)
    if (parsed) items[key] = parsed
  }
  for (const key of Object.keys(itemsRaw)) {
    if (key === "s5_previous") {
      // Leave legacy stored s5_previous data alone even though section 5 no longer asks it.
      const parsed = readAnswerEntry(itemsRaw[key], "yna")
      if (parsed) items[key] = parsed
      continue
    }
    if (!isPerRecordContactKey(key) || !perRecordContactId(key)) continue
    const parsed = readAnswerEntry(itemsRaw[key], "cna")
    if (parsed) items[key] = parsed
  }
  const sectionsRaw =
    raw.sections && typeof raw.sections === "object" && !Array.isArray(raw.sections)
      ? (raw.sections as Record<string, unknown>)
      : {}
  const sections: Record<string, InterviewSectionConfirm> = {}
  for (const n of INTERVIEW_SECTIONS.map((section) => section.number)) {
    const key = sectionKey(n)
    const parsed = readSectionConfirm(sectionsRaw[key])
    if (parsed) sections[key] = parsed
  }
  const decisionsRaw =
    raw.clientDecisions && typeof raw.clientDecisions === "object" && !Array.isArray(raw.clientDecisions)
      ? (raw.clientDecisions as Record<string, unknown>)
      : {}
  const clientDecisions: Record<string, InterviewClientDecision> = {}
  for (const [key, entry] of Object.entries(decisionsRaw)) {
    if (!key.trim()) continue
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue
    const row = entry as Record<string, unknown>
    if (row.choice !== "used" && row.choice !== "kept") continue
    if (typeof row.at !== "string" || !row.at.trim()) continue
    const decision: InterviewClientDecision = { choice: row.choice, at: row.at }
    if (typeof row.recordId === "string" && row.recordId.trim()) {
      decision.recordId = row.recordId
    }
    const restore = readClientDecisionRestore(row.restore)
    if (restore) decision.restore = restore
    clientDecisions[key] = decision
  }
  return { version: 1, items, sections, clientDecisions }
}

/**
 * Drop per-record answers whose ids are no longer in the living contact lists.
 * Static keys are unchanged.
 */
export function dropMissingPerRecordAnswers(
  answers: InterviewAnswersJson,
  living: { emergencyContactIds: readonly string[]; medicalContactIds: readonly string[] }
): InterviewAnswersJson {
  const ec = new Set(living.emergencyContactIds)
  const mc = new Set(living.medicalContactIds)
  const items: Record<string, InterviewItemAnswer> = {}
  for (const [key, answer] of Object.entries(answers.items)) {
    if (key.startsWith(S4_EC_PREFIX)) {
      const id = perRecordContactId(key)
      if (!id || !ec.has(id)) continue
    } else if (key.startsWith(S4_MC_PREFIX)) {
      const id = perRecordContactId(key)
      if (!id || !mc.has(id)) continue
    }
    items[key] = answer
  }
  return {
    version: 1,
    items,
    sections: answers.sections,
    clientDecisions: answers.clientDecisions ?? {},
  }
}

/** Copy prior interview item values unconfirmed; do not copy sections or clientDecisions. */
export function prefillAnswersForReview(source: InterviewAnswersJson): InterviewAnswersJson {
  const items: Record<string, InterviewItemAnswer> = {}
  for (const [key, answer] of Object.entries(source.items)) {
    const kind = kindForInterviewItemKey(key)
    if (!kind) continue
    if (!isValueAllowedForKind(kind, answer.value)) continue
    items[key] = { value: answer.value, confirmed: false }
  }
  return { version: 1, items, sections: {}, clientDecisions: {} }
}

function readId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null
}

function readClientDecisionRestore(value: unknown): ClientDecisionRestore | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  if (row.kind === "prescriber") {
    const linkedProfessionalId = readId(row.linkedProfessionalId)
    const medicalContactId = readId(row.medicalContactId)
    if (!linkedProfessionalId || !medicalContactId) return null
    const taking = row.previousTakingMedication
    return {
      kind: "prescriber",
      previousProfessionalId: readId(row.previousProfessionalId),
      previousTakingMedication: taking === "yes" || taking === "no" ? taking : null,
      createdContact: row.createdContact === true,
      linkedProfessionalId,
      medicalContactId,
    }
  }
  if (row.kind === "gp" || row.kind === "professional") {
    const linkedProfessionalId = readId(row.linkedProfessionalId)
    const medicalContactId = readId(row.medicalContactId)
    if (!linkedProfessionalId || !medicalContactId) return null
    if (row.kind === "gp") {
      return {
        kind: "gp",
        previousMainProfessionalId: readId(row.previousMainProfessionalId),
        createdContact: row.createdContact === true,
        contactCreatedByLink: row.contactCreatedByLink === true || row.createdContact === true,
        linkedProfessionalId,
        medicalContactId,
      }
    }
    return {
      kind: "professional",
      createdContact: row.createdContact === true,
      contactCreatedByLink: row.contactCreatedByLink === true || row.createdContact === true,
      linkedProfessionalId,
      medicalContactId,
    }
  }
  if (row.kind === "claim") {
    const createdClaimId = readId(row.createdClaimId)
    const written = row.written && typeof row.written === "object" && !Array.isArray(row.written)
      ? (row.written as Record<string, unknown>)
      : null
    const claimTypeId = written ? readId(written.claimTypeId) : null
    if (!createdClaimId || !claimTypeId || !written) return null
    const textOrNull = (value: unknown) => (typeof value === "string" ? value : null)
    return {
      kind: "claim",
      createdClaimId,
      written: {
        claimTypeId,
        insuranceOrganisationId: readId(written.insuranceOrganisationId),
        insuranceReferenceNumber: textOrNull(written.insuranceReferenceNumber),
        startDate: textOrNull(written.startDate),
        endDate: textOrNull(written.endDate),
        planManagement: textOrNull(written.planManagement),
      },
    }
  }
  if (row.kind === "plan_manager") {
    const claimId = readId(row.claimId)
    const linkedOrganisationId = readId(row.linkedOrganisationId)
    if (!claimId || !linkedOrganisationId) return null
    return {
      kind: "plan_manager",
      claimId,
      previousPlanManagerId: readId(row.previousPlanManagerId),
      linkedOrganisationId,
    }
  }
  if (row.kind === "history_entry") {
    const createdIssueId = readId(row.createdIssueId)
    if (!createdIssueId) return null
    return { kind: "history_entry", createdIssueId }
  }
  return null
}

export function setClientDecision(
  answers: InterviewAnswersJson,
  fieldKey: string,
  choice: "used" | "kept",
  at: string = new Date().toISOString()
): InterviewAnswersJson {
  if (!fieldKey.trim()) return answers
  return {
    ...answers,
    clientDecisions: {
      ...answers.clientDecisions,
      [fieldKey]: { choice, at },
    },
  }
}

/** A choice that saved a record. Always stores what to put back. */
export function setSavedClientDecision(
  answers: InterviewAnswersJson,
  fieldKey: string,
  at: string,
  recordId: string,
  restore: ClientDecisionRestore
): InterviewAnswersJson {
  if (!fieldKey.trim() || !recordId.trim()) return answers
  return {
    ...answers,
    clientDecisions: {
      ...answers.clientDecisions,
      [fieldKey]: { choice: "used", at, recordId, restore },
    },
  }
}

/** Clear one client decision (Undo on cross, or after deleting a ticked issue). */
export function clearClientDecision(
  answers: InterviewAnswersJson,
  fieldKey: string
): InterviewAnswersJson {
  if (!fieldKey.trim() || !(fieldKey in (answers.clientDecisions ?? {}))) return answers
  const clientDecisions = { ...answers.clientDecisions }
  delete clientDecisions[fieldKey]
  return { ...answers, clientDecisions }
}

export function statusItemForAnswer(answer: InterviewItemAnswer | undefined): StatusItem {
  if (!answer) return { hasValue: false, confirmed: false }
  return { hasValue: true, confirmed: answer.confirmed }
}

export function interviewItemStatus(answer: InterviewItemAnswer | undefined) {
  return itemStatus(statusItemForAnswer(answer))
}

/**
 * Interview section status (Round AQ / AR):
 * - done when sections[n] is confirmed and every question is answered
 * - not started when nothing answered, nothing pre-filled, not confirmed
 * - otherwise in progress: "N to answer" (left), "N client changes", or "Ready to confirm"
 */
export function interviewSectionStatus(
  section: InterviewSectionDef,
  answers: InterviewAnswersJson,
  extraItems: readonly InterviewItemDef[] = [],
  options?: {
    waitingClientChanges?: number
    extraUnanswered?: number
    /** When set (sections 11, 13, 14), replaces the computed unanswered count. */
    unansweredCount?: number
    /** Open warnings count (FM-11). Defaults to unanswered when omitted. */
    warningCount?: number
    /** Round BR.2 two-rule counts for sections 1–10 and 15: not-recorded rows & unsettled client lines. */
    twoRuleCounts?: { toAnswer: number; toCheck: number }
    /** True when the section has external answers (e.g. prefilled Stressors on section 15). */
    hasAnyAnswer?: boolean
  }
): SectionStatus {
  const allItems = [...section.items, ...extraItems]
  const confirmed = isSectionConfirmed(answers, section.number)
  const displayLetter = String(interviewSectionDisplayNumber(section.number))

  if (options?.twoRuleCounts) {
    const toAnswer = Math.max(0, options.twoRuleCounts.toAnswer)
    const toCheck = Math.max(0, options.twoRuleCounts.toCheck)
    const warningCount =
      options.warningCount != null ? Math.max(0, options.warningCount) : toAnswer + toCheck
    const anyTouched =
      options.hasAnyAnswer === true ||
      allItems.some((item) => Boolean(answers.items[item.key]))
    let status: SectionStatus["status"]
    if (confirmed) {
      status = "done"
    } else if (toAnswer > 0) {
      status = "left"
    } else if (toCheck > 0) {
      status = "to_confirm"
    } else if (anyTouched) {
      status = "to_confirm"
    } else {
      status = "not_started"
    }
    return {
      groupLabel: section.id,
      letter: displayLetter,
      title: section.title,
      status,
      left: confirmed ? 0 : toAnswer,
      toConfirm: 0,
      toCheck: confirmed ? 0 : toCheck,
      clientChanges: 0,
      hasDefaults: true,
      ...(confirmed && warningCount > 0 ? { warnings: warningCount } : {}),
    }
  }

  const unanswered =
    options?.unansweredCount != null
      ? Math.max(0, options.unansweredCount)
      : unansweredQuestionCount(section, answers, extraItems) +
        Math.max(0, options?.extraUnanswered ?? 0)
  const warningCount =
    options?.warningCount != null ? Math.max(0, options.warningCount) : unanswered
  const waitingClientChanges = Math.max(0, options?.waitingClientChanges ?? 0)
  const anyPrefilled = allItems.some((item) => {
    const answer = answers.items[item.key]
    return Boolean(answer && !answer.confirmed)
  })
  const anyQuestionAnswered = questionItemsInSection(section, extraItems).some(
    (item) => Boolean(answers.items[item.key])
  )
  const anyDetailsTouched =
    detailsItemsInSection(section, extraItems).some((item) => Boolean(answers.items[item.key])) ||
    (section.number === 11 &&
      Object.keys(answers.clientDecisions ?? {}).some((key) => key.startsWith("relationships.")))

  let status: SectionStatus["status"]
  let left = unanswered
  let toConfirm = 0
  if (confirmed) {
    status = "done"
    left = 0
  } else if (
    !anyQuestionAnswered &&
    !anyPrefilled &&
    !anyDetailsTouched &&
    waitingClientChanges === 0
  ) {
    status = "not_started"
    left = unanswered
  } else if (unanswered > 0) {
    status = "left"
  } else {
    // Questions done (or none); waiting for Confirm section (and maybe client changes).
    status = "to_confirm"
    toConfirm = 0
  }

  return {
    groupLabel: section.id,
    letter: displayLetter,
    title: section.title,
    status,
    left,
    toConfirm,
    clientChanges: !confirmed && waitingClientChanges > 0 && unanswered === 0 ? waitingClientChanges : 0,
    hasDefaults: false,
    ...(confirmed && warningCount > 0 ? { warnings: warningCount } : {}),
  }
}

/**
 * Per-record confirm rows under section 4 whenever matching records exist
 * (shown before the parent is answered, so the practitioner can see what's on file).
 */
export function section4ExtraItems(input: {
  answers: InterviewAnswersJson
  emergencyContacts: Array<{ id: string; label: string }>
  gpContacts: Array<{ id: string; label: string }>
  otherMedicalContacts: Array<{ id: string; label: string }>
}): InterviewItemDef[] {
  const extras: InterviewItemDef[] = []
  for (const contact of input.emergencyContacts) {
    extras.push({ key: `${S4_EC_PREFIX}${contact.id}`, label: contact.label, kind: "cna" })
  }
  for (const contact of input.gpContacts) {
    extras.push({ key: `${S4_MC_PREFIX}${contact.id}`, label: contact.label, kind: "cna" })
  }
  for (const contact of input.otherMedicalContacts) {
    extras.push({ key: `${S4_MC_PREFIX}${contact.id}`, label: contact.label, kind: "cna" })
  }
  return extras
}

/**
 * Per-record rows under a section 4 parent. GP / Other treating professionals
 * only take `s4_mc:` keys so emergency contacts never appear twice (Round AR.1).
 */
export function section4ExtrasAfterParent(
  parentKey: string,
  extras: readonly InterviewItemDef[],
  gpMedicalIds: ReadonlySet<string>
): InterviewItemDef[] {
  if (parentKey === "s4_emergency") {
    return extras.filter((item) => item.key.startsWith(S4_EC_PREFIX))
  }
  if (parentKey === "s4_gp") {
    return extras.filter((item) => {
      if (!item.key.startsWith(S4_MC_PREFIX)) return false
      const id = perRecordContactId(item.key)
      return id != null && gpMedicalIds.has(id)
    })
  }
  if (parentKey === "s4_other_professionals") {
    return extras.filter((item) => {
      if (!item.key.startsWith(S4_MC_PREFIX)) return false
      const id = perRecordContactId(item.key)
      return id != null && !gpMedicalIds.has(id)
    })
  }
  return []
}

/**
 * Mark every unanswered question in the section Not applicable (confirmed).
 * Details items are left alone — Confirm section signs those off.
 */
export function applyNothingToRecord(
  answers: InterviewAnswersJson,
  sectionNumber: number
): InterviewAnswersJson {
  const section = INTERVIEW_SECTIONS.find((item) => item.number === sectionNumber)
  if (!section) return answers
  const items = { ...answers.items }
  for (const item of section.items) {
    if (!isQuestionKind(item.kind)) continue
    if (items[item.key]) continue
    if (!isValueAllowedForKind(item.kind, "not_applicable")) continue
    items[item.key] = { value: "not_applicable", confirmed: true }
  }
  return {
    version: 1,
    items,
    sections: answers.sections,
    clientDecisions: answers.clientDecisions ?? {},
  }
}

export function setItemAnswer(
  answers: InterviewAnswersJson,
  key: string,
  value: InterviewAnswerValue
): InterviewAnswersJson {
  const validated = validateItemAnswer(key, value)
  if (!validated.ok) return answers
  return {
    version: 1,
    items: {
      ...answers.items,
      [key]: { value: validated.value, confirmed: true },
    },
    sections: answers.sections,
    clientDecisions: answers.clientDecisions ?? {},
  }
}

/** Sections that are not yet confirmed (Complete uses this). */
export function sectionsNotConfirmed(answers: InterviewAnswersJson): number[] {
  return INTERVIEW_SECTIONS.filter((section) => !isSectionConfirmed(answers, section.number)).map(
    (section) => section.number
  )
}

/** Screening mirror: yes→yes, no→no, not_applicable→no. Missing → not written (finalise uses not_asked). */
export function mirrorScreeningValue(value: InterviewAnswerValue | undefined): ScreeningAnswer | null {
  if (value === "yes") return "yes"
  if (value === "no" || value === "not_applicable") return "no"
  return null
}

export function screeningFromInterviewAnswers(answers: InterviewAnswersJson): ScreeningAnswers {
  const screening: ScreeningAnswers = {}
  for (const key of CLIENT_HISTORY_KEYS) {
    const answer = answers.items[`s8_${key}`]
    if (!answer) continue
    const mirrored = mirrorScreeningValue(answer.value)
    if (mirrored) screening[key] = mirrored
  }
  for (const key of FAMILY_HISTORY_KEYS) {
    const answer = answers.items[`s9_${key}`]
    if (!answer) continue
    const mirrored = mirrorScreeningValue(answer.value)
    if (mirrored) screening[key] = mirrored
  }
  return screening
}

/** Merge interview screening mirrors into existing screening (interview keys win when set). */
export function mergeScreeningMirror(
  existing: ScreeningAnswers,
  answers: InterviewAnswersJson
): ScreeningAnswers {
  return { ...existing, ...screeningFromInterviewAnswers(answers) }
}

/** Block answer mirror: yes→yes, no|not_applicable→none. */
export function mirrorBlockValue(value: InterviewAnswerValue | undefined): BlockAnswer | "" {
  if (value === "yes") return "yes"
  if (value === "no" || value === "not_applicable") return "none"
  return ""
}

export type BlockAnswerMirrorKey = keyof Pick<
  RelationshipBlockAnswers,
  "previousRelationships" | "motherOtherRelationships" | "fatherOtherRelationships" | "caregiverArrangements"
>

/** Keys in answers_json that mirror a top-level block answer column. */
export const BLOCK_ANSWER_MIRRORS: { itemKey: string; blockKey: BlockAnswerMirrorKey }[] = [
  { itemKey: "s5_previous", blockKey: "previousRelationships" },
  { itemKey: "s6_mother_other", blockKey: "motherOtherRelationships" },
  { itemKey: "s6_father_other", blockKey: "fatherOtherRelationships" },
  { itemKey: "s6_caregiver", blockKey: "caregiverArrangements" },
]

export function blockAnswersFromInterview(
  answers: InterviewAnswersJson
): Partial<Record<BlockAnswerMirrorKey, BlockAnswer>> {
  const out: Partial<Record<BlockAnswerMirrorKey, BlockAnswer>> = {}
  for (const { itemKey, blockKey } of BLOCK_ANSWER_MIRRORS) {
    const answer = answers.items[itemKey]
    if (!answer) continue
    const mirrored = mirrorBlockValue(answer.value)
    if (mirrored) out[blockKey] = mirrored
  }
  return out
}

export function optionsForKind(kind: InterviewAnswerKind): { value: InterviewAnswerValue; label: string }[] {
  return allowedValuesForKind(kind).map((value) => ({
    value,
    label:
      value === "yes"
        ? "Yes"
        : value === "no"
          ? "No"
          : value === "not_applicable"
            ? "Not applicable"
            : value === "confirmed"
              ? "Confirmed"
              : value === "lives_with_others"
                ? "Lives with others"
                : "Lives alone",
  }))
}

export function historyScreeningKeyFromItemKey(itemKey: string): HistoryQuestionKey | null {
  if (itemKey.startsWith("s8_")) {
    const key = itemKey.slice(3) as HistoryQuestionKey
    return (CLIENT_HISTORY_KEYS as readonly string[]).includes(key) ? key : null
  }
  if (itemKey.startsWith("s9_")) {
    const key = itemKey.slice(3) as HistoryQuestionKey
    return (FAMILY_HISTORY_KEYS as readonly string[]).includes(key) ? key : null
  }
  return null
}

export function formatSectionList(numbers: number[]): string {
  if (numbers.length === 0) return ""
  if (numbers.length === 1) return `Section ${numbers[0]}`
  if (numbers.length === 2) return `Sections ${numbers[0]} and ${numbers[1]}`
  return `Sections ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`
}
