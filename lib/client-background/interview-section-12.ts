/**
 * Section 12 ("Primary caregivers and siblings") pure model — Round BR.3.
 *
 * - "Who raised you" multi-choice (biological parents + caregiver arrangements with rough years)
 * - Biological parents status tap list (includes Unknown)
 * - Parent's other relationship "Status to check" rule (current relationship cannot show ended status)
 * - Section 12 unplaced people detection + placement options
 * - Section 12 warnings and interview pill status (no client lines, no Yes/No/N/A)
 *
 * Pure — no database, no DOM.
 */

import {
  INTERVIEW_SECTIONS,
  interviewSectionStatus,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import { isArrangementType, isPreviousBlockStatus } from "@/lib/client-background/relationship-blocks"
import {
  arrangementTypeLabel,
  BIOLOGICAL_PARENTS_STATUS_LABELS,
  BIOLOGICAL_PARENTS_STATUSES,
  CURRENT_BLOCK_STATUS_LABELS,
  NEVER_IN_A_RELATIONSHIP,
  PREVIOUS_BLOCK_STATUS_LABELS,
  type ArrangementType,
  type BiologicalParentsStatus,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import type { SectionStatus } from "@/lib/section-status"

export type WhoRaisedYouChoiceId = "biological_parents" | ArrangementType

export type WhoRaisedYouOption = {
  id: WhoRaisedYouChoiceId
  /** Full wording inside the "Who raised you" picker panel. */
  panelLabel: string
  /** Short wording in the neutral summary line. */
  shortLabel: string
}

export const WHO_RAISED_YOU_OPTIONS: readonly WhoRaisedYouOption[] = [
  {
    id: "biological_parents",
    panelLabel: "Biological parents (together or separately)",
    shortLabel: "Biological parents",
  },
  {
    id: "adoption",
    panelLabel: "Adoptive parents",
    shortLabel: "Adoptive parents",
  },
  {
    id: "grandparent_care",
    panelLabel: "Grandparents",
    shortLabel: "Grandparents",
  },
  {
    id: "other_relatives",
    panelLabel: "Other relatives (aunts, uncles and so on)",
    shortLabel: "Other relatives",
  },
  {
    id: "foster_care",
    panelLabel: "Foster care",
    shortLabel: "Foster care",
  },
  {
    id: "residential",
    panelLabel: "Residential care",
    shortLabel: "Residential care",
  },
  {
    id: "other",
    panelLabel: "Other (describe)",
    shortLabel: "Other",
  },
] as const

export type WhoRaisedYouArrangementDraft = {
  arrangementType: ArrangementType
  blockId?: string | null
  startedOn: string
  endedOn: string
  arrangementDetail: string
}

export type WhoRaisedYouValue = {
  biologicalParents: boolean
  arrangements: WhoRaisedYouArrangementDraft[]
}

/** Normalise legacy `kinship_care` to `other_relatives` without a migration. */
export function normalizeArrangementType(
  raw: string | null | undefined
): ArrangementType | "" {
  const value = (raw ?? "").trim()
  if (value === "kinship_care") return "other_relatives"
  if (
    value === "adoption" ||
    value === "grandparent_care" ||
    value === "other_relatives" ||
    value === "foster_care" ||
    value === "residential" ||
    value === "other"
  ) {
    return value
  }
  return ""
}

/** Read the current "Who raised you" selections from stored relationship blocks. */
export function whoRaisedYouFromBlocks(
  blocks: readonly RelationshipBlock[]
): WhoRaisedYouValue {
  const bio = blocks.find((block) => block.kind === "biological_parents")
  const biologicalParents = bio?.raisedClient === true
  const arrangements: WhoRaisedYouArrangementDraft[] = blocks
    .filter((block) => block.kind === "caregiver_arrangement")
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .flatMap((block) => {
      const normalized = normalizeArrangementType(block.arrangementType)
      if (!normalized) return []
      return [
        {
          arrangementType: normalized,
          blockId: block.relationshipBlockId,
          startedOn: block.startedOn.trim(),
          endedOn: block.endedOn.trim(),
          arrangementDetail: normalized === "other" ? block.arrangementDetail.trim() : "",
        },
      ]
    })
  return { biologicalParents, arrangements }
}

export type WhoRaisedYouSaveInput = {
  biologicalParents: boolean
  arrangements: Array<{
    arrangementType: ArrangementType
    blockId?: string | null
    startedOn?: string
    endedOn?: string
    arrangementDetail?: string
  }>
}

export type WhoRaisedYouSavePlan = {
  bioUpdate: { relationshipBlockId: string; raisedClient: boolean } | null
  arrangementUpdates: Array<{
    relationshipBlockId: string
    arrangementType: ArrangementType
    arrangementDetail: string | null
    startedOn: string | null
    endedOn: string | null
  }>
  arrangementInserts: Array<{
    arrangementType: ArrangementType
    arrangementDetail: string | null
    startedOn: string | null
    endedOn: string | null
    displayOrder: number
  }>
  arrangementDeleteIds: string[]
}

/**
 * Compute DB mutations for "Who raised you" (pure, tested without a DB):
 * - Sets `raisedClient` on the `biological_parents` block (never writes to `arrangementDetail`).
 * - Keeps typed `arrangementDetail` only for `"other"` caregiver arrangements.
 * - Leaves unchecked arrangements in place when people are attached to them.
 */
export function planWhoRaisedYouSave(input: {
  existingBlocks: ReadonlyArray<{
    relationshipBlockId: string
    kind: string
    arrangementType: string | null
    displayOrder: number
  }>
  blockIdsWithPeople: ReadonlySet<string>
  value: WhoRaisedYouSaveInput
}): WhoRaisedYouSavePlan {
  const bio = input.existingBlocks.find((block) => block.kind === "biological_parents")
  const bioUpdate = bio
    ? { relationshipBlockId: bio.relationshipBlockId, raisedClient: input.value.biologicalParents }
    : null

  const existingArrangements = input.existingBlocks.filter(
    (block) => block.kind === "caregiver_arrangement"
  )
  const keptBlockIds = new Set<string>()
  let nextOrder =
    input.existingBlocks.reduce((max, row) => Math.max(max, row.displayOrder), -1) + 1

  const arrangementUpdates: WhoRaisedYouSavePlan["arrangementUpdates"] = []
  const arrangementInserts: WhoRaisedYouSavePlan["arrangementInserts"] = []

  for (const item of input.value.arrangements) {
    if (!isArrangementType(item.arrangementType)) continue
    const startedOn = (item.startedOn ?? "").trim() || null
    const endedOn = (item.endedOn ?? "").trim() || null
    const arrangementDetail =
      item.arrangementType === "other"
        ? (item.arrangementDetail ?? "").trim() || null
        : null

    const match =
      (item.blockId
        ? existingArrangements.find(
            (b) => b.relationshipBlockId === item.blockId && !keptBlockIds.has(b.relationshipBlockId)
          )
        : undefined) ??
      existingArrangements.find(
        (b) =>
          (b.arrangementType === item.arrangementType ||
            (b.arrangementType === "kinship_care" &&
              item.arrangementType === "other_relatives")) &&
          !keptBlockIds.has(b.relationshipBlockId)
      )

    if (match) {
      keptBlockIds.add(match.relationshipBlockId)
      arrangementUpdates.push({
        relationshipBlockId: match.relationshipBlockId,
        arrangementType: item.arrangementType,
        arrangementDetail,
        startedOn,
        endedOn,
      })
    } else {
      arrangementInserts.push({
        arrangementType: item.arrangementType,
        arrangementDetail,
        startedOn,
        endedOn,
        displayOrder: nextOrder++,
      })
    }
  }

  const arrangementDeleteIds = existingArrangements
    .filter(
      (existing) =>
        !keptBlockIds.has(existing.relationshipBlockId) &&
        !input.blockIdsWithPeople.has(existing.relationshipBlockId)
    )
    .map((existing) => existing.relationshipBlockId)

  return { bioUpdate, arrangementUpdates, arrangementInserts, arrangementDeleteIds }
}

function yearOnly(value: string): string {
  return /^(\d{4})/.exec(value.trim())?.[1] ?? ""
}

function roughYearRange(startedOn: string, endedOn: string): string {
  const start = yearOnly(startedOn)
  const end = yearOnly(endedOn)
  if (start && end) return `about ${start}–${end}`
  if (start) return `from ${start}`
  if (end) return `until ${end}`
  return ""
}

/**
 * Format the neutral "Who raised you" summary line:
 * e.g. "Biological parents · Grandparents (about 1985–1990)", or null when nothing recorded.
 */
export function formatWhoRaisedYouSummary(
  blocks: readonly RelationshipBlock[]
): string | null {
  const state = whoRaisedYouFromBlocks(blocks)
  const parts: string[] = []
  if (state.biologicalParents) parts.push("Biological parents")
  for (const item of state.arrangements) {
    const base = arrangementTypeLabel(item.arrangementType, item.arrangementDetail)
    if (!base) continue
    const range = roughYearRange(item.startedOn, item.endedOn)
    parts.push(range ? `${base} (${range})` : base)
  }
  return parts.length > 0 ? parts.join(" · ") : null
}

/** Biological parents' relationship status options (tap list, includes Unknown). */
export const BIOLOGICAL_PARENTS_STATUS_OPTIONS: ReadonlyArray<{
  value: BiologicalParentsStatus
  label: string
}> = BIOLOGICAL_PARENTS_STATUSES.map((value) => ({
  value,
  label: BIOLOGICAL_PARENTS_STATUS_LABELS[value],
}))

/** Format the biological parents' status line, e.g. "Divorced · 1972–2020", or null when empty. */
export function formatBiologicalParentsStatusLine(
  block: RelationshipBlock | null | undefined
): string | null {
  if (!block) return null
  const raw = block.status.trim()
  if (!raw) return null
  let label = ""
  if (raw === "other") label = block.statusDetail.trim() || "Other"
  else if (raw === NEVER_IN_A_RELATIONSHIP) label = "Never in a relationship"
  else if (raw in BIOLOGICAL_PARENTS_STATUS_LABELS) {
    label = BIOLOGICAL_PARENTS_STATUS_LABELS[raw as BiologicalParentsStatus]
  } else if (raw in CURRENT_BLOCK_STATUS_LABELS) {
    label = CURRENT_BLOCK_STATUS_LABELS[raw as keyof typeof CURRENT_BLOCK_STATUS_LABELS]
  } else if (raw in PREVIOUS_BLOCK_STATUS_LABELS) {
    label = PREVIOUS_BLOCK_STATUS_LABELS[raw as keyof typeof PREVIOUS_BLOCK_STATUS_LABELS]
  } else {
    label = raw
  }
  const start = yearOnly(block.startedOn)
  const end = yearOnly(block.endedOn)
  const span = start && end ? `${start}–${end}` : start ? `since ${start}` : end ? `until ${end}` : ""
  return span ? `${label} · ${span}` : label
}

/**
 * BR.3 rule: a parent's other relationship that is current (no end date) cannot
 * show an ended status like "Divorced · current". Flag it as "Status to check".
 */
export function parentOtherStatusNeedsCheck(
  block: Pick<RelationshipBlock, "kind" | "status" | "endedOn">
): boolean {
  if (block.kind !== "parent_other") return false
  if (block.endedOn.trim().length > 0) return false
  return isPreviousBlockStatus(block.status)
}

/**
 * People belonging to Section 12 who are not placed in any live relationship block.
 * Excludes intimate partner/child roles (owned by Section 11).
 */
export function caregiverUnplacedPeople(
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): RelationshipRecord[] {
  const blockIds = new Set(blocks.map((block) => block.relationshipBlockId))
  return people.filter((person) => {
    if (person.relationshipBlockId && blockIds.has(person.relationshipBlockId)) {
      return false
    }
    if (person.blockRole === "partner" || person.blockRole === "child") return false
    if (
      person.relationshipToClient === "current_partner" ||
      person.relationshipToClient === "prior_partner" ||
      person.relationshipToClient === "child_biological" ||
      person.relationshipToClient === "child_step"
    ) {
      return false
    }
    return true
  })
}

export type CaregiverPlacementOption = {
  id: string
  blockId: string
  label: string
  defaultRole: "parent" | "partner" | "sibling" | "caregiver"
}

/** Placement destinations for an unplaced person in Section 12. */
export function caregiverPlacementOptions(
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): CaregiverPlacementOption[] {
  const options: CaregiverPlacementOption[] = []
  const bio = blocks.find((block) => block.kind === "biological_parents")
  if (bio) {
    options.push({
      id: `block:${bio.relationshipBlockId}:sibling`,
      blockId: bio.relationshipBlockId,
      label: "Biological parents (as sibling)",
      defaultRole: "sibling",
    })
  }
  for (const block of blocks.filter((b) => b.kind === "parent_other")) {
    const side = block.parentSide === "father" ? "Father's" : "Mother's"
    const partner = people.find(
      (p) => p.relationshipBlockId === block.relationshipBlockId && p.blockRole === "partner"
    )
    const partnerHint = partner?.givenName.trim() ? ` (${partner.givenName.trim()})` : ""
    options.push({
      id: `block:${block.relationshipBlockId}:partner`,
      blockId: block.relationshipBlockId,
      label: `${side} other relationship${partnerHint} (as partner)`,
      defaultRole: "partner",
    })
    options.push({
      id: `block:${block.relationshipBlockId}:sibling`,
      blockId: block.relationshipBlockId,
      label: `${side} other relationship${partnerHint} (as half / step sibling)`,
      defaultRole: "sibling",
    })
  }
  for (const block of blocks.filter((b) => b.kind === "caregiver_arrangement")) {
    const label = arrangementTypeLabel(block.arrangementType, block.arrangementDetail) || "Caregiver arrangement"
    options.push({
      id: `block:${block.relationshipBlockId}:caregiver`,
      blockId: block.relationshipBlockId,
      label: `${label} (as caregiver)`,
      defaultRole: "caregiver",
    })
  }
  return options
}

/**
 * Section 12 warnings (FM-11, BR.3):
 * 1. "Who raised you" not recorded;
 * 2. Biological parents' relationship not recorded;
 * 3. Any recorded person in this section not placed in a relationship;
 * 4. Any parent's other relationship with a status to check (current + ended status).
 */
export function section12Warnings(input: {
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
}): string[] {
  const warnings: string[] = []

  if (!formatWhoRaisedYouSummary(input.blocks)) {
    warnings.push("Who raised you: not recorded")
  }

  const bio = input.blocks.find((block) => block.kind === "biological_parents")
  if (!formatBiologicalParentsStatusLine(bio)) {
    warnings.push("Biological parents' relationship: not recorded")
  }

  for (const person of caregiverUnplacedPeople(input.blocks, input.people)) {
    const name = person.givenName.trim() || "Unnamed person"
    warnings.push(`${name}: not placed`)
  }

  for (const block of input.blocks) {
    if (!parentOtherStatusNeedsCheck(block)) continue
    const side = block.parentSide === "father" ? "Father's" : "Mother's"
    warnings.push(`${side} other relationship: status to check`)
  }

  return warnings
}

/** Header pill & chip status for Section 12 in interview mode. */
export function section12InterviewStatus(input: {
  answers: InterviewAnswersJson
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
}): SectionStatus {
  const section = INTERVIEW_SECTIONS.find((item) => item.number === 12)!
  const warnings = section12Warnings({ blocks: input.blocks, people: input.people })
  const base = interviewSectionStatus(section, input.answers, [], {
    unansweredCount: warnings.length,
    warningCount: warnings.length,
  })
  return {
    ...base,
    hasDefaults: true,
    // When nothing is flagged and not confirmed, show "Ready to confirm" (not "Not started").
    status:
      base.status === "done"
        ? "done"
        : warnings.length > 0
          ? "left"
          : "to_confirm",
  }
}
