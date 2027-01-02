/**
 * What an imported NetSCID-5 result shows on its results page (AT-23), as plain data for
 * the shared Summary and sections. The interview and the personality interview are stored
 * in the same shape, so both use this. Reads the stored report only.
 */

import { storedRow, storedSection, type AnswerRow, type AnswerSection } from "@/lib/assessments/answer-rows"
import type { ResultSummaryLine } from "@/lib/assessments/lramp-summary"
import { countCriteria, isFollowUp } from "@/lib/netscid/criteria-counts"
import type { NetscidDiagnosis, NetscidItem, NetscidStoredData } from "@/lib/netscid/stored"
import { CODES_NOTE, criteriaCountWords, icd10 } from "@/lib/sage-sr/result-content"

const MET_GROUP = "Meets the DSM-5 criteria"
/** An episode is part of a diagnosis, never one by itself. */
const EPISODE_GROUP = "Mood episodes"
const NOT_MET_GROUP = "Does not meet all the criteria"

type Part = {
  name: string
  items: NetscidItem[]
  diagnosis: NetscidDiagnosis | null
  /** At least one symptom was rated present, fully or in part, or its features were marked significant. */
  rated: boolean
}

function storedData(stored: unknown): NetscidStoredData | null {
  const data = stored as Partial<NetscidStoredData> | null
  if (!data?.diagnoses || !data.items) return null
  return {
    diagnoses: data.diagnoses,
    items: data.items,
    significantFeatures: data.significantFeatures ?? [],
    notes: data.notes ?? null,
  }
}

/** The interview's short names, written out. */
function partName(section: string): string {
  return section.replace(/\bMDE\b/, "Major Depressive Episode").replace(/\bEp\. /, "Episode ")
}

function parts(data: NetscidStoredData): Part[] {
  const byName = new Map<string, Part>()
  for (const item of data.items) {
    const part = byName.get(item.section) ?? {
      name: partName(item.section),
      items: [],
      diagnosis: data.diagnoses.find((entry) => entry.label === item.section) ?? null,
      rated: data.significantFeatures.includes(item.section),
    }
    part.items.push(item)
    part.rated ||= /^(Threshold|Subthreshold)$/.test(item.rating)
    byName.set(item.section, part)
  }
  return [...byName.values()]
}

const isEpisode = (part: Part) => /\bEpisode\b/.test(part.name)

/** Only when the interview rated it absent, or answered every question No. A skip says nothing. */
function isNotPresent(part: Part): boolean {
  if (part.rated || part.diagnosis || part.name.startsWith("Skip ")) return false
  const ratings = part.items.map((item) => item.rating)
  return ratings.includes("Absent") || ratings.every((rating) => rating === "No" || rating === "False")
}

function arrange(data: NetscidStoredData) {
  const all = parts(data)
  const met = data.diagnoses.map((diagnosis) => ({
    diagnosis,
    // A diagnosis such as a mood disorder is made from several parts, so it can have none of its own.
    part: all.find((part) => part.diagnosis === diagnosis) ?? null,
  }))
  const rated = all.filter((part) => part.rated && !part.diagnosis)
  return {
    met,
    episodes: rated.filter(isEpisode),
    notMet: rated.filter((part) => !isEpisode(part)),
    notPresent: all.filter(isNotPresent),
    others: all.filter((part) => !part.rated && !part.diagnosis),
  }
}

export function netscidSummary(stored: unknown): ResultSummaryLine[] {
  const data = storedData(stored)
  if (!data) return []
  const { met, episodes, notMet } = arrange(data)
  const value = (items: NetscidItem[], without: string) => {
    const count = countCriteria(items)
    return count ? criteriaCountWords(count) : without
  }
  const lines: ResultSummaryLine[] = [
    ...met.map(({ diagnosis, part }) => ({
      label: diagnosis.label,
      value: value(part?.items ?? [], "All criteria met"),
      group: MET_GROUP,
    })),
    ...episodes.map((part) => ({
      label: part.name,
      value: value(part.items, "Some symptoms present"),
      group: EPISODE_GROUP,
    })),
    ...notMet.map((part) => ({
      label: part.name,
      value: value(part.items, "Some symptoms present"),
      group: NOT_MET_GROUP,
    })),
  ]
  if (met.length === 0) lines.unshift({ label: "Result", value: "No disorder met its criteria" })
  return [...lines, { label: "", value: CODES_NOTE, note: true }]
}

function itemRows(items: readonly NetscidItem[]): AnswerRow[] {
  return items.flatMap((item) => {
    const depth = isFollowUp(item.reference) ? 1 : 0
    const row = storedRow(item.question, item.rating, { depth, reference: item.reference })
    return item.note ? [row, storedRow("Note", item.note, { depth: depth + 1 })] : [row]
  })
}

const closed = (title: string, rows: AnswerRow[]) => storedSection(title, rows, { startClosed: true })

export function netscidSections(stored: unknown): AnswerSection[] {
  const data = storedData(stored)
  if (!data) return []
  const { met, episodes, notMet, notPresent, others } = arrange(data)
  const sections = [
    ...met.map(({ diagnosis, part }) =>
      closed(diagnosis.label, [
        storedRow("ICD-10 code", icd10(diagnosis.icd10Code)),
        ...(diagnosis.specifier ? [storedRow("Specifier", diagnosis.specifier)] : []),
        ...itemRows(part?.items ?? []),
      ])
    ),
    ...[...episodes, ...notMet].map((part) =>
      closed(part.name, [
        ...(data.significantFeatures.includes(part.name)
          ? [storedRow("Clinically significant features", "Yes")]
          : []),
        ...itemRows(part.items),
      ])
    ),
  ]
  if (notPresent.length > 0) {
    sections.push(closed("Not present", [storedRow("Disorders and symptoms", notPresent.map((part) => part.name))]))
  }
  if (data.notes) sections.push(closed("Interview notes", [storedRow("Notes", data.notes)]))
  if (others.length > 0) {
    sections.push(
      closed(
        "Other answers",
        others.flatMap((part) => [{ kind: "subheading" as const, label: part.name }, ...itemRows(part.items)])
      )
    )
  }
  return sections
}
