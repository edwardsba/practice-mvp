/**
 * What an imported NetSCID-5 result shows on its results page (AT-23), as plain data for
 * the shared Summary and sections. The interview and the personality interview are stored
 * in the same shape, so both use this. Reads the stored report only.
 */

import { storedRow, storedSection, type AnswerRow, type AnswerSection } from "@/lib/assessments/answer-rows"
import type { ResultSummaryLine } from "@/lib/assessments/lramp-summary"
import { CODES_NOTE, criteriaCountWords, icd10 } from "@/lib/sage-sr/result-content"

/** One question of the interview, in its own words and order. */
export type NetscidItem = {
  /** The interview's own number for it: A1, F2, PD4. */
  reference: string
  question: string
  /** As printed: Threshold, Subthreshold, Absent, Present, Yes, No or a number. */
  rating: string
  /** The interviewer's note on the item, when there is one. */
  note?: string | null
  /** A question asked only because of the one above it. */
  followUp?: boolean
}

export type NetscidDisorder = {
  disorder: string
  /** As printed under the diagnosis, such as "Recurrent, moderate". */
  specifier?: string | null
  /** The current code. The report prints older ones. */
  icd10Code: string | null
  meetsCriteria: boolean
  /** Left out when the interview has no count for this disorder. */
  criteria?: { met: number; total: number; needed: number } | null
  items: NetscidItem[]
}

/** `assessment_results.structured_score_json` of NETSCID5 and NETSCID5_PD. */
export type NetscidStoredData = {
  disorders: NetscidDisorder[]
  /** Disorders the interview ruled out, by the name it prints. */
  notPresent: string[]
}

const MET_GROUP = "Meets the DSM-5 criteria"
const BELOW_GROUP = "Below the threshold"

function storedData(stored: unknown): NetscidStoredData | null {
  const data = stored as Partial<NetscidStoredData> | null
  return data?.disorders ? { disorders: data.disorders, notPresent: data.notPresent ?? [] } : null
}

/** Disorders that meet their criteria first, each group in the interview's order. */
function inOrder(data: NetscidStoredData): NetscidDisorder[] {
  return [
    ...data.disorders.filter((entry) => entry.meetsCriteria),
    ...data.disorders.filter((entry) => !entry.meetsCriteria),
  ]
}

export function netscidSummary(stored: unknown): ResultSummaryLine[] {
  const data = storedData(stored)
  if (!data) return []
  const lines: ResultSummaryLine[] = inOrder(data).map((entry) => ({
    label: entry.disorder,
    value: entry.criteria ? criteriaCountWords(entry.criteria) : icd10(entry.icd10Code),
    group: entry.meetsCriteria ? MET_GROUP : BELOW_GROUP,
  }))
  if (!data.disorders.some((entry) => entry.meetsCriteria)) {
    lines.unshift({ label: "Result", value: "No disorder met its criteria" })
  }
  return [...lines, { label: "", value: CODES_NOTE, note: true }]
}

function disorderSection(entry: NetscidDisorder): AnswerSection {
  const rows: AnswerRow[] = []
  if (entry.meetsCriteria) rows.push(storedRow("ICD-10 code", icd10(entry.icd10Code)))
  if (entry.specifier?.trim()) rows.push(storedRow("Specifier", entry.specifier))
  for (const item of entry.items) {
    const depth = item.followUp ? 1 : 0
    rows.push(storedRow(item.question, item.rating, { depth, reference: item.reference }))
    if (item.note?.trim()) rows.push(storedRow("Note", item.note, { depth: depth + 1 }))
  }
  return storedSection(entry.disorder, rows, { startClosed: true })
}

export function netscidSections(stored: unknown): AnswerSection[] {
  const data = storedData(stored)
  if (!data) return []
  const sections = inOrder(data).map(disorderSection)
  if (data.notPresent.length > 0) {
    sections.push(
      storedSection("Not present", [storedRow("Disorders", data.notPresent)], { startClosed: true })
    )
  }
  return sections
}
