/**
 * Interview section 5 (Intimate relationships and children) — AZ.4 + AZ.4 fix.
 * Pure helpers: status line (with tree agreement), past relationships & children
 * comparison lines, unplaced names, yellow prompts, warnings & Accept (FM-11).
 */

import type { PersonListEntry } from "@/lib/assessments/form-lists"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  clearClientDecision,
  confirmSectionAnswers,
  INTERVIEW_SECTIONS,
  setClientDecision,
  type InterviewAnswersJson,
  type InterviewClientDecision,
} from "@/lib/client-background/interview-answers"
import type { YnLineTone } from "@/lib/client-background/interview-yn-line"
import {
  statusExpectsCurrentPartner,
  statusExpectsPreviousPartner,
} from "@/lib/client-background/relationship-blocks"
import {
  CLIENT_RELATIONSHIP_STATUS_LABELS,
  CURRENT_BLOCK_STATUS_LABELS,
  PREVIOUS_BLOCK_STATUS_LABELS,
  type ClientRelationshipStatus,
  type ClientRelationshipStatusValue,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"

const SECTION_5 = INTERVIEW_SECTIONS.find((section) => section.id === "intimate")!

export const RELATIONSHIP_STATUS_FIELD_KEY = "relationships.status"

export type UnplacedPersonKind = "partner" | "past" | "child"

export type UnplacedPersonRow = {
  kind: UnplacedPersonKind
  index: number
  /** Display name (first name / initials, or CP-11 seed title). */
  name: string
  fieldKey: string
  /** Settled when placed (used + recordId) or deleted (kept). */
  decision: InterviewClientDecision | null
  settled: boolean
  rowLabel: string
}

export type StatusLineModel = {
  tone: YnLineTone
  /** Recorded status label, or "Not recorded" (client status when purple). */
  recordedLabel: string
  /** Second line of the status button (always present unless green with blank/in_person). */
  clientLine: string | null
  needsAnswer: boolean
  isClientChange: boolean
  clientStatus: ClientRelationshipStatus | null
  recordedStatus: ClientRelationshipStatus | ""
}

export type RelationshipComparisonLineModel = {
  tone: "done" | "attention"
  text: string
  isWarning: boolean
  warningLabel: string | null
  /** Only true for yellow Children "Client: Yes · none recorded". */
  showAddAction: boolean
}

export type Section5Prompt =
  | { id: "partner_needed"; label: string; action: "add_partner" }
  | { id: "former_partner_needed"; label: string; action: "add_previous" }
  | { id: "previous_status_missing"; label: string; blockId: string }

export type Section5ConfirmCounts = {
  /** Warning count after accepting any purple status (drives pre-confirm counts & dialog). */
  unanswered: number
  warningCount: number
  clientChanges: number
  unplacedCount: number
  statusLine: StatusLineModel
  pastLine: RelationshipComparisonLineModel
  childrenLine: RelationshipComparisonLineModel
  unplaced: UnplacedPersonRow[]
  prompts: Section5Prompt[]
  /** Warnings shown in the ConfirmDialog (purple status excluded because Accept settles it). */
  warnings: string[]
  /** Warnings including a purple status line (used when already confirmed without accepting). */
  warningsIncludingPurple: string[]
  waitingFieldKeys: string[]
}

function personFieldKey(kind: UnplacedPersonKind, index: number): string {
  return `relationships.person.${kind}.${index}`
}

export function parsePersonFieldKey(
  fieldKey: string
): { kind: UnplacedPersonKind; index: number } | null {
  const match = /^relationships\.person\.(partner|past|child)\.(\d+)$/.exec(fieldKey)
  if (!match) return null
  return { kind: match[1] as UnplacedPersonKind, index: Number(match[2]) }
}

/** Display name for a self-report person (first name / initials, else CP-11 seed). */
export function personListDisplayName(entry: PersonListEntry): string {
  const name = entry.firstName?.trim()
  if (name) return name
  const seed = entry.seedTitle?.trim()
  if (seed) return seed
  return "Unnamed"
}

function rowLabelFor(kind: UnplacedPersonKind, name: string): string {
  if (kind === "partner") return `Partner: ${name}`
  if (kind === "past") return `Past partner: ${name}`
  return `Child: ${name}`
}

function statusLabel(status: string, other = ""): string {
  if (!status) return "Not recorded"
  if (status === "other") return other.trim() || "Other"
  if (status in CLIENT_RELATIONSHIP_STATUS_LABELS) {
    return CLIENT_RELATIONSHIP_STATUS_LABELS[status as ClientRelationshipStatus]
  }
  return status
}

function decisionFor(
  answers: InterviewAnswersJson,
  fieldKey: string
): InterviewClientDecision | null {
  return answers.clientDecisions?.[fieldKey] ?? null
}

function isSettledDecision(decision: InterviewClientDecision | null): boolean {
  if (!decision) return false
  if (decision.choice === "kept") return true
  if (decision.choice === "used" && decision.recordId) return true
  return false
}

type ClientStatusSource =
  | { kind: "no_self_report" }
  | { kind: "blank" }
  | { kind: "in_person" }
  | { kind: "answered"; status: ClientRelationshipStatus; other: string }

function clientStatusSource(
  suggestions: ClientBackgroundSuggestions | null | undefined
): ClientStatusSource {
  if (!suggestions) return { kind: "no_self_report" }
  if (suggestions.relationshipStatusInPerson) return { kind: "in_person" }
  const row = suggestions.relationshipStatus
  if (!row) return { kind: "blank" }
  const raw = row.apply.relationshipStatus || ""
  if (raw === "in_person") return { kind: "in_person" }
  if (!raw) return { kind: "blank" }
  return {
    kind: "answered",
    status: raw as ClientRelationshipStatus,
    other: row.apply.relationshipStatusOther ?? "",
  }
}

/**
 * When there is no client status (no self-report, blank, or in person),
 * a recorded status turns green if it agrees with the section 5 tree:
 * - Partnered + Separated: current block exists with a partner and matching block status.
 * - Single: no current block.
 * - Divorced / Widowed: no current block and at least one previous block.
 * - Other: never (stays yellow until tapped).
 */
export function statusAgreesWithTree(
  recordedStatus: ClientRelationshipStatus | "",
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): boolean {
  if (!recordedStatus || recordedStatus === "other") return false
  const currentBlocks = blocks.filter((block) => block.kind === "client_current")
  if (statusExpectsCurrentPartner(recordedStatus)) {
    return currentBlocks.some(
      (block) =>
        block.status === recordedStatus &&
        people.some(
          (person) =>
            person.relationshipBlockId === block.relationshipBlockId &&
            person.blockRole === "partner"
        )
    )
  }
  if (recordedStatus === "single") {
    return currentBlocks.length === 0
  }
  if (statusExpectsPreviousPartner(recordedStatus)) {
    return currentBlocks.length === 0 && blocks.some((block) => block.kind === "client_previous")
  }
  return false
}

function greenSecondLine(source: ClientStatusSource): string | null {
  if (source.kind === "answered") {
    return `Client: ${statusLabel(source.status, source.other)}`
  }
  if (source.kind === "no_self_report") return "No self-report"
  return null
}

function yellowSecondLine(source: ClientStatusSource): string {
  if (source.kind === "answered") {
    return `Client: ${statusLabel(source.status, source.other)} · tap to confirm or change`
  }
  if (source.kind === "no_self_report") {
    return "No self-report · tap to confirm or change"
  }
  if (source.kind === "in_person") {
    return "Client: I'd rather talk about it in person · tap to confirm or change"
  }
  return "Client: not answered · tap to confirm or change"
}

/**
 * FM-9 colours for the relationship status line.
 * - Purple: client answered and nothing recorded.
 * - Green: practitioner confirmed in this interview, OR matches client, OR
 *   no client status and recorded status agrees with the tree.
 * - Yellow: differs from client (unconfirmed), OR no client status and
 *   recorded status is missing / disagrees with the tree / is Other.
 */
export function relationshipStatusLineModel(input: {
  recorded: ClientRelationshipStatusValue
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
  blocks?: readonly RelationshipBlock[]
  people?: readonly RelationshipRecord[]
}): StatusLineModel {
  const source = clientStatusSource(input.suggestions)
  const recordedStatus = (input.recorded.relationshipStatus || "") as ClientRelationshipStatus | ""
  const recordedOther = input.recorded.relationshipStatusOther ?? ""
  const recordedLabel = statusLabel(recordedStatus, recordedOther)
  const decision = decisionFor(input.answers, RELATIONSHIP_STATUS_FIELD_KEY)
  const confirmed = decision?.choice === "used" || decision?.choice === "kept"
  const clientStatus = source.kind === "answered" ? source.status : null
  const clientOther = source.kind === "answered" ? source.other : ""

  const recordedEmpty = !recordedStatus
  const matchesClient =
    source.kind === "answered" &&
    recordedStatus === source.status &&
    (source.status !== "other" || recordedOther.trim() === clientOther.trim())

  // Practitioner confirmed in this interview → green.
  if (confirmed && !recordedEmpty) {
    return {
      tone: "done",
      recordedLabel,
      clientLine: greenSecondLine(source),
      needsAnswer: false,
      isClientChange: false,
      clientStatus,
      recordedStatus,
    }
  }

  // Client answered: client's answer decides.
  if (source.kind === "answered") {
    const clientLabel = statusLabel(source.status, source.other)
    if (matchesClient) {
      return {
        tone: "done",
        recordedLabel,
        clientLine: `Client: ${clientLabel}`,
        needsAnswer: false,
        isClientChange: false,
        clientStatus,
        recordedStatus,
      }
    }
    if (recordedEmpty) {
      return {
        tone: "client",
        recordedLabel: clientLabel,
        clientLine: `Client: ${clientLabel} · tap to confirm or change`,
        needsAnswer: false,
        isClientChange: true,
        clientStatus,
        recordedStatus,
      }
    }
    return {
      tone: "attention",
      recordedLabel,
      clientLine: `Client: ${clientLabel} · tap to confirm or change`,
      needsAnswer: true,
      isClientChange: false,
      clientStatus,
      recordedStatus,
    }
  }

  // No client status (no self-report, blank, or in person): green when recorded agrees with tree.
  if (
    !recordedEmpty &&
    statusAgreesWithTree(recordedStatus, input.blocks ?? [], input.people ?? [])
  ) {
    return {
      tone: "done",
      recordedLabel,
      clientLine: greenSecondLine(source),
      needsAnswer: false,
      isClientChange: false,
      clientStatus: null,
      recordedStatus,
    }
  }

  return {
    tone: "attention",
    recordedLabel,
    clientLine: yellowSecondLine(source),
    needsAnswer: true,
    isClientChange: false,
    clientStatus: null,
    recordedStatus,
  }
}

function countPreviousBlocks(blocks: readonly RelationshipBlock[]): number {
  return blocks.filter((block) => block.kind === "client_previous").length
}

function countIntimateChildren(
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): number {
  const intimateIds = new Set(
    blocks
      .filter(
        (block) =>
          block.kind === "client_current" ||
          block.kind === "client_previous" ||
          block.kind === "client_other_children"
      )
      .map((block) => block.relationshipBlockId)
  )
  return people.filter(
    (person) =>
      person.blockRole === "child" &&
      person.relationshipBlockId &&
      intimateIds.has(person.relationshipBlockId)
  ).length
}

function comparisonLine(input: {
  label: "Past relationships" | "Children"
  hasSelfReport: boolean
  sourceKind: string
  recordedCount: number
  allowAddAction: boolean
}): RelationshipComparisonLineModel {
  if (!input.hasSelfReport) {
    return {
      tone: "done",
      text: "No self-report",
      isWarning: false,
      warningLabel: null,
      showAddAction: false,
    }
  }
  if (input.sourceKind === "yes") {
    if (input.recordedCount > 0) {
      return {
        tone: "done",
        text: `Client: Yes · ${input.recordedCount} recorded`,
        isWarning: false,
        warningLabel: null,
        showAddAction: false,
      }
    }
    return {
      tone: "attention",
      text: "Client: Yes · none recorded",
      isWarning: true,
      warningLabel: `${input.label}: none recorded`,
      showAddAction: input.allowAddAction,
    }
  }
  if (input.sourceKind === "no") {
    if (input.recordedCount === 0) {
      return {
        tone: "done",
        text: "Client: No",
        isWarning: false,
        warningLabel: null,
        showAddAction: false,
      }
    }
    return {
      tone: "attention",
      text: `Client: No · ${input.recordedCount} recorded`,
      isWarning: true,
      warningLabel: `${input.label}: different from the client`,
      showAddAction: false,
    }
  }
  if (input.sourceKind === "in_person") {
    return {
      tone: "attention",
      text: "Client: I'd rather talk about it in person",
      isWarning: true,
      warningLabel: `${input.label}: client wants to talk in person`,
      showAddAction: false,
    }
  }
  return {
    tone: "attention",
    text: "Client: not answered",
    isWarning: true,
    warningLabel: `${input.label}: not answered`,
    showAddAction: false,
  }
}

/** Past relationships coloured line (3c). Recorded = previous blocks in the tree. */
export function pastRelationshipsLineModel(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  blocks: readonly RelationshipBlock[]
}): RelationshipComparisonLineModel {
  return comparisonLine({
    label: "Past relationships",
    hasSelfReport: Boolean(input.suggestions),
    sourceKind: input.suggestions?.hasPastRelationships?.source.kind ?? "blank",
    recordedCount: countPreviousBlocks(input.blocks),
    allowAddAction: false,
  })
}

/** Children coloured line (3e). Recorded = children in any section 5 block. */
export function childrenLineModel(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
}): RelationshipComparisonLineModel {
  return comparisonLine({
    label: "Children",
    hasSelfReport: Boolean(input.suggestions),
    sourceKind: input.suggestions?.hasChildren?.source.kind ?? "blank",
    recordedCount: countIntimateChildren(input.blocks, input.people),
    allowAddAction: true,
  })
}

/**
 * Unplaced self-report people still waiting to be placed or deleted.
 * Names already in the tree with the same spelling stay listed until settled
 * (Ben: place or delete is the only way off the list).
 */
export function section5UnplacedPeople(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
}): UnplacedPersonRow[] {
  const suggestions = input.suggestions
  const decisions = input.answers.clientDecisions ?? {}
  const rows: UnplacedPersonRow[] = []
  if (!suggestions) return rows

  const partners = suggestions.partnerPeople ?? []
  partners.forEach((entry, index) => {
    const fieldKey = personFieldKey("partner", index)
    const decision = decisions[fieldKey] ?? null
    if (isSettledDecision(decision)) return
    const name = personListDisplayName(entry)
    rows.push({
      kind: "partner",
      index,
      name,
      fieldKey,
      decision,
      settled: false,
      rowLabel: rowLabelFor("partner", name),
    })
  })

  const past = suggestions.pastPartnerPeople ?? []
  past.forEach((entry, index) => {
    const fieldKey = personFieldKey("past", index)
    const decision = decisions[fieldKey] ?? null
    if (isSettledDecision(decision)) return
    const name = personListDisplayName(entry)
    rows.push({
      kind: "past",
      index,
      name,
      fieldKey,
      decision,
      settled: false,
      rowLabel: rowLabelFor("past", name),
    })
  })

  const children = suggestions.childPeople ?? []
  children.forEach((entry, index) => {
    const fieldKey = personFieldKey("child", index)
    const decision = decisions[fieldKey] ?? null
    if (isSettledDecision(decision)) return
    const name = personListDisplayName(entry)
    rows.push({
      kind: "child",
      index,
      name,
      fieldKey,
      decision,
      settled: false,
      rowLabel: rowLabelFor("child", name),
    })
  })

  return rows
}

export function section5UnplacedChildren(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
}): UnplacedPersonRow[] {
  return section5UnplacedPeople(input).filter((row) => row.kind === "child")
}

function hasCurrentPartner(
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): boolean {
  const currentIds = new Set(
    blocks.filter((block) => block.kind === "client_current").map((block) => block.relationshipBlockId)
  )
  return people.some(
    (person) =>
      person.blockRole === "partner" &&
      person.relationshipBlockId &&
      currentIds.has(person.relationshipBlockId)
  )
}

function hasPreviousBlock(blocks: readonly RelationshipBlock[]): boolean {
  return blocks.some((block) => block.kind === "client_previous")
}

function previousBlocksMissingStatus(blocks: readonly RelationshipBlock[]): RelationshipBlock[] {
  return blocks.filter((block) => block.kind === "client_previous" && !block.status.trim())
}

/**
 * Effective status for yellow prompts: the file value, or the client's answer
 * while the status line is still purple (mockup screen 1: De facto + Partner details needed).
 */
export function effectiveStatusForPrompts(input: {
  recordedStatus: ClientRelationshipStatusValue
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
  blocks?: readonly RelationshipBlock[]
  people?: readonly RelationshipRecord[]
}): string {
  const recorded = input.recordedStatus.relationshipStatus || ""
  if (recorded) return recorded
  const line = relationshipStatusLineModel({
    recorded: input.recordedStatus,
    suggestions: input.suggestions,
    answers: input.answers,
    blocks: input.blocks,
    people: input.people,
  })
  return line.clientStatus ?? ""
}

/**
 * Yellow prompts for section 5 (partner needed, former partner, missing status on previous block).
 * Children now use the dedicated Children coloured line (3e).
 */
export function section5YellowPrompts(input: {
  recordedStatus: ClientRelationshipStatusValue
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
}): Section5Prompt[] {
  const prompts: Section5Prompt[] = []
  const status = effectiveStatusForPrompts(input)

  if (statusExpectsCurrentPartner(status) && !hasCurrentPartner(input.blocks, input.people)) {
    prompts.push({
      id: "partner_needed",
      label: "Partner details needed",
      action: "add_partner",
    })
  }

  if (statusExpectsPreviousPartner(status) && !hasPreviousBlock(input.blocks)) {
    prompts.push({
      id: "former_partner_needed",
      label: "Former partner details needed",
      action: "add_previous",
    })
  }

  for (const block of previousBlocksMissingStatus(input.blocks)) {
    prompts.push({
      id: "previous_status_missing",
      label: "Previous relationship: status not recorded",
      blockId: block.relationshipBlockId,
    })
  }

  return prompts
}

function statusWarningLabel(statusLine: StatusLineModel, includePurple: boolean): string | null {
  if (statusLine.tone === "done") return null
  if (statusLine.tone === "client") {
    return includePurple ? "Relationship status: not confirmed" : null
  }
  if (!statusLine.recordedStatus) return "Relationship status: not recorded"
  if (statusLine.clientStatus != null) return "Relationship status: different from the client"
  return "Relationship status: needs confirmation"
}

function buildSection5Warnings(input: {
  unplaced: readonly UnplacedPersonRow[]
  statusLine: StatusLineModel
  prompts: readonly Section5Prompt[]
  pastLine: RelationshipComparisonLineModel
  childrenLine: RelationshipComparisonLineModel
  includePurpleStatus: boolean
}): string[] {
  const warnings: string[] = []
  if (input.unplaced.length > 0) {
    warnings.push(
      input.unplaced.length === 1
        ? "1 person from the self-report not placed yet"
        : `${input.unplaced.length} people from the self-report not placed yet`
    )
  }
  const statusWarning = statusWarningLabel(input.statusLine, input.includePurpleStatus)
  if (statusWarning) warnings.push(statusWarning)
  for (const prompt of input.prompts) {
    warnings.push(prompt.label)
  }
  if (input.pastLine.warningLabel) warnings.push(input.pastLine.warningLabel)
  if (input.childrenLine.warningLabel) warnings.push(input.childrenLine.warningLabel)
  return warnings
}

export function section5ConfirmCounts(input: {
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null | undefined
  recordedStatus: ClientRelationshipStatusValue
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
}): Section5ConfirmCounts {
  const statusLine = relationshipStatusLineModel({
    recorded: input.recordedStatus,
    suggestions: input.suggestions,
    answers: input.answers,
    blocks: input.blocks,
    people: input.people,
  })
  const pastLine = pastRelationshipsLineModel({
    suggestions: input.suggestions,
    blocks: input.blocks,
  })
  const childrenLine = childrenLineModel({
    suggestions: input.suggestions,
    blocks: input.blocks,
    people: input.people,
  })
  const unplaced = section5UnplacedPeople({
    suggestions: input.suggestions,
    answers: input.answers,
  })
  const prompts = section5YellowPrompts(input)

  const warnings = buildSection5Warnings({
    unplaced,
    statusLine,
    prompts,
    pastLine,
    childrenLine,
    includePurpleStatus: false,
  })
  const warningsIncludingPurple = buildSection5Warnings({
    unplaced,
    statusLine,
    prompts,
    pastLine,
    childrenLine,
    includePurpleStatus: true,
  })

  const clientChanges = statusLine.isClientChange ? 1 : 0
  const waitingFieldKeys: string[] = []
  if (statusLine.isClientChange) waitingFieldKeys.push(RELATIONSHIP_STATUS_FIELD_KEY)

  return {
    unanswered: warnings.length,
    warningCount: warnings.length,
    clientChanges,
    unplacedCount: unplaced.length,
    statusLine,
    pastLine,
    childrenLine,
    unplaced,
    prompts,
    warnings,
    warningsIncludingPurple,
    waitingFieldKeys,
  }
}

export type AcceptSection5Result =
  | { ok: true; answers: InterviewAnswersJson; applyStatus: ClientRelationshipStatusValue | null }
  | { ok: false; error: string }

/**
 * Accept purple relationship status, then confirm section 5 (FM-11: warnings never block).
 * Never places or deletes names; leaves yellow items yellow.
 */
export function prepareAcceptSection5(input: {
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  recordedStatus: ClientRelationshipStatusValue
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
  expectedFieldKeys: readonly unknown[]
  at: string
}): AcceptSection5Result {
  const counts = section5ConfirmCounts({
    answers: input.answers,
    suggestions: input.suggestions,
    recordedStatus: input.recordedStatus,
    blocks: input.blocks,
    people: input.people,
  })
  const waiting = counts.waitingFieldKeys
  const expected = new Set(
    input.expectedFieldKeys.filter((key): key is string => typeof key === "string" && key.trim().length > 0)
  )
  if (
    expected.size !== input.expectedFieldKeys.length ||
    expected.size !== waiting.length ||
    waiting.some((key) => !expected.has(key))
  ) {
    return {
      ok: false,
      error: "The client's answers waiting in this section have changed. Reload the page and try again.",
    }
  }

  let answers = input.answers
  let applyStatus: ClientRelationshipStatusValue | null = null

  if (waiting.includes(RELATIONSHIP_STATUS_FIELD_KEY) && input.suggestions?.relationshipStatus) {
    const apply = input.suggestions.relationshipStatus.apply
    applyStatus = {
      relationshipStatus: (apply.relationshipStatus || "") as ClientRelationshipStatus | "",
      relationshipStatusOther: apply.relationshipStatusOther ?? "",
    }
    answers = setClientDecision(answers, RELATIONSHIP_STATUS_FIELD_KEY, "used", input.at)
  }

  const confirmed = confirmSectionAnswers(answers, SECTION_5.number, {}, [], input.at)
  if (!confirmed.ok) return { ok: false, error: confirmed.error }
  return { ok: true, answers: confirmed.answers, applyStatus }
}

export function recordUnplacedPersonDecision(
  answers: InterviewAnswersJson,
  fieldKey: string,
  choice: "used" | "kept",
  at: string,
  recordId?: string
): InterviewAnswersJson {
  return setClientDecision(answers, fieldKey, choice, at, recordId)
}

export function clearUnplacedPersonDecision(
  answers: InterviewAnswersJson,
  fieldKey: string
): InterviewAnswersJson {
  return clearClientDecision(answers, fieldKey)
}

/** Placement options for the Relationship field on NewPersonDraftForm. */
export type PlacementOption = {
  id: string
  label: string
  disabled?: boolean
  note?: string
}

export function placementOptionsForUnplaced(input: {
  kind: UnplacedPersonKind
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
  recordedStatus: ClientRelationshipStatusValue
}): PlacementOption[] {
  if (input.kind === "partner") {
    const hasPartner = hasCurrentPartner(input.blocks, input.people)
    return [
      {
        id: "current",
        label: "Current relationship",
        disabled: hasPartner,
        note: hasPartner ? "A partner is already recorded in the current relationship." : undefined,
      },
    ]
  }
  if (input.kind === "past") {
    return [{ id: "new_previous", label: "New past relationship" }]
  }

  const options: PlacementOption[] = []
  const current = input.blocks
    .filter((block) => block.kind === "client_current")
    .sort((a, b) => a.displayOrder - b.displayOrder)
  for (const block of current) {
    const partner = input.people
      .filter((person) => person.relationshipBlockId === block.relationshipBlockId && person.blockRole === "partner")
      .sort((a, b) => a.displayOrder - b.displayOrder)[0]
    const status =
      (block.status && block.status in CURRENT_BLOCK_STATUS_LABELS
        ? CURRENT_BLOCK_STATUS_LABELS[block.status as keyof typeof CURRENT_BLOCK_STATUS_LABELS]
        : "") ||
      statusLabel(input.recordedStatus.relationshipStatus, input.recordedStatus.relationshipStatusOther)
    const name = partner?.givenName.trim()
    options.push({
      id: `block:${block.relationshipBlockId}`,
      label: name ? `With ${name} (${status.toLowerCase() || "current"})` : `Current (${status || "relationship"})`,
    })
  }
  const previous = input.blocks
    .filter((block) => block.kind === "client_previous")
    .sort((a, b) => a.displayOrder - b.displayOrder)
  for (const block of previous) {
    const partner = input.people
      .filter((person) => person.relationshipBlockId === block.relationshipBlockId && person.blockRole === "partner")
      .sort((a, b) => a.displayOrder - b.displayOrder)[0]
    const status =
      block.status && block.status in PREVIOUS_BLOCK_STATUS_LABELS
        ? PREVIOUS_BLOCK_STATUS_LABELS[block.status as keyof typeof PREVIOUS_BLOCK_STATUS_LABELS]
        : "previous"
    const name = partner?.givenName.trim()
    options.push({
      id: `block:${block.relationshipBlockId}`,
      label: name ? `With ${name} (${status.toLowerCase()})` : `Previous (${status.toLowerCase()})`,
    })
  }
  options.push({ id: "other_children", label: "No partner recorded" })
  return options
}

export function blockHeadingNeedsStatusAttention(block: RelationshipBlock): boolean {
  return block.kind === "client_previous" && !block.status.trim()
}

export { SECTION_5 }
