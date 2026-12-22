/**
 * Interview section 11 (Intimate relationships and children) — BR.6.
 * Pure helpers: status line (with tree agreement), Married before / Other past
 * relationships / Children comparison lines, yellow prompts, warnings & Accept (FM-11).
 * People-placing flow removed (FM-10 people retired in BACKGROUND_SR v5).
 */

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  confirmSectionAnswers,
  INTERVIEW_SECTIONS,
  setClientDecision,
  type InterviewAnswersJson,
  type InterviewClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  CLIENT_IN_PERSON,
  CLIENT_SKIPPED,
  clientAnswerColour,
  clientAnswerText,
  type ClientAnswerState,
} from "@/lib/client-background/client-answer-colour"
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

/** Previous relationship block statuses that represent a prior marriage. */
export const PREVIOUS_MARRIAGE_STATUSES: ReadonlySet<string> = new Set([
  "divorced",
  "married_separated",
  "widowed",
  "married",
])

export function isPreviousMarriageBlock(block: RelationshipBlock): boolean {
  return block.kind === "client_previous" && PREVIOUS_MARRIAGE_STATUSES.has(block.status)
}

export function isOtherPreviousRelationshipBlock(block: RelationshipBlock): boolean {
  return (
    block.kind === "client_previous" &&
    block.status.trim().length > 0 &&
    !PREVIOUS_MARRIAGE_STATUSES.has(block.status)
  )
}

export type StatusLineModel = {
  state: ClientAnswerState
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
  state: ClientAnswerState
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
  statusLine: StatusLineModel
  /** Null when an old v4 self-report did not ask "Married before". */
  marriedBeforeLine: RelationshipComparisonLineModel | null
  /** Null when an old v4 self-report did not ask "Other past relationships". */
  otherPastLine: RelationshipComparisonLineModel | null
  childrenLine: RelationshipComparisonLineModel
  prompts: Section5Prompt[]
  /** Warnings shown in the ConfirmDialog (purple status excluded because Accept settles it). */
  warnings: string[]
  /** Warnings including a purple status line (used when already confirmed without accepting). */
  warningsIncludingPurple: string[]
  waitingFieldKeys: string[]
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
 * a recorded status turns green if it agrees with the section 11 tree:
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
    return clientAnswerText(statusLabel(source.status, source.other))
  }
  if (source.kind === "no_self_report") return "No self-report"
  return null
}

function yellowSecondLine(source: ClientStatusSource): string {
  if (source.kind === "answered") {
    return `${clientAnswerText(statusLabel(source.status, source.other))} · tap to confirm or change`
  }
  if (source.kind === "no_self_report") {
    return "No self-report · tap to confirm or change"
  }
  if (source.kind === "in_person") {
    return `${CLIENT_IN_PERSON} · tap to confirm or change`
  }
  return `${CLIENT_SKIPPED} · tap to confirm or change`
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
      state: "settled",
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
        state: "settled",
        recordedLabel,
        clientLine: clientAnswerText(clientLabel),
        needsAnswer: false,
        isClientChange: false,
        clientStatus,
        recordedStatus,
      }
    }
    if (recordedEmpty) {
      return {
        state: "waiting",
        recordedLabel: clientLabel,
        clientLine: `${clientAnswerText(clientLabel)} · tap to confirm or change`,
        needsAnswer: false,
        isClientChange: true,
        clientStatus,
        recordedStatus,
      }
    }
    return {
      state: "different",
      recordedLabel,
      clientLine: `${clientAnswerText(clientLabel)} · tap to confirm or change`,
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
      state: "settled",
      recordedLabel,
      clientLine: greenSecondLine(source),
      needsAnswer: false,
      isClientChange: false,
      clientStatus: null,
      recordedStatus,
    }
  }

  return {
    state:
      source.kind === "blank"
        ? "skipped_yes_no"
        : source.kind === "in_person"
          ? "in_person_yes_no"
          : "different",
    recordedLabel,
    clientLine: yellowSecondLine(source),
    needsAnswer: true,
    isClientChange: false,
    clientStatus: null,
    recordedStatus,
  }
}

function countPreviousMarriageBlocks(blocks: readonly RelationshipBlock[]): number {
  return blocks.filter(isPreviousMarriageBlock).length
}

function countOtherPreviousBlocks(blocks: readonly RelationshipBlock[]): number {
  return blocks.filter(isOtherPreviousRelationshipBlock).length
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
  label: "Married before" | "Other past relationships" | "Children"
  hasSelfReport: boolean
  sourceKind: string
  recordedCount: number
  allowAddAction: boolean
}): RelationshipComparisonLineModel {
  if (!input.hasSelfReport) {
    return {
      state: "settled",
      text: "No self-report",
      isWarning: false,
      warningLabel: null,
      showAddAction: false,
    }
  }
  if (input.sourceKind === "yes") {
    if (input.recordedCount > 0) {
      return {
        state: "settled",
        text: `${clientAnswerText("Yes")} · ${input.recordedCount} recorded`,
        isWarning: false,
        warningLabel: null,
        showAddAction: false,
      }
    }
    return {
      state: "different",
      text: `${clientAnswerText("Yes")} · none recorded`,
      isWarning: true,
      warningLabel: `${input.label}: none recorded`,
      showAddAction: input.allowAddAction,
    }
  }
  if (input.sourceKind === "no") {
    if (input.recordedCount === 0) {
      return {
        state: "settled",
        text: clientAnswerText("No"),
        isWarning: false,
        warningLabel: null,
        showAddAction: false,
      }
    }
    return {
      state: "different",
      text: `${clientAnswerText("No")} · ${input.recordedCount} recorded`,
      isWarning: true,
      warningLabel: `${input.label}: different from the client`,
      showAddAction: false,
    }
  }
  if (input.sourceKind === "in_person") {
    return {
      state: "in_person_yes_no",
      text: CLIENT_IN_PERSON,
      isWarning: true,
      warningLabel: `${input.label}: client wants to talk in person`,
      showAddAction: false,
    }
  }
  return {
    state: "skipped_yes_no",
    text: CLIENT_SKIPPED,
    isWarning: true,
    warningLabel: `${input.label}: not answered`,
    showAddAction: false,
  }
}

/**
 * "Married before" coloured line: Yes with a previous married or divorced
 * relationship recorded is green, otherwise yellow.
 * Returns null on a legacy v4 self-report that did not ask this question.
 */
export function marriedBeforeLineModel(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  blocks: readonly RelationshipBlock[]
}): RelationshipComparisonLineModel | null {
  if (!input.suggestions) {
    return comparisonLine({
      label: "Married before",
      hasSelfReport: false,
      sourceKind: "blank",
      recordedCount: countPreviousMarriageBlocks(input.blocks),
      allowAddAction: false,
    })
  }
  if (!input.suggestions.marriedBefore) return null
  return comparisonLine({
    label: "Married before",
    hasSelfReport: true,
    sourceKind: input.suggestions.marriedBefore.source.kind,
    recordedCount: countPreviousMarriageBlocks(input.blocks),
    allowAddAction: false,
  })
}

/**
 * "Other past relationships" coloured line: Yes with a non-marriage previous
 * relationship recorded is green, otherwise yellow.
 * Returns null on a legacy v4 self-report that did not ask this question.
 */
export function otherPastRelationshipsLineModel(input: {
  suggestions: ClientBackgroundSuggestions | null | undefined
  blocks: readonly RelationshipBlock[]
}): RelationshipComparisonLineModel | null {
  if (!input.suggestions) {
    return comparisonLine({
      label: "Other past relationships",
      hasSelfReport: false,
      sourceKind: "blank",
      recordedCount: countOtherPreviousBlocks(input.blocks),
      allowAddAction: false,
    })
  }
  if (!input.suggestions.otherPastRelationships) return null
  return comparisonLine({
    label: "Other past relationships",
    hasSelfReport: true,
    sourceKind: input.suggestions.otherPastRelationships.source.kind,
    recordedCount: countOtherPreviousBlocks(input.blocks),
    allowAddAction: false,
  })
}

/** Children coloured line. Recorded = children in any section 11 block. */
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
 * while the status line is still purple.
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
 * Yellow prompts for section 11 (partner needed, former partner, missing status on previous block).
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
  const colour = clientAnswerColour(statusLine.state)
  if (colour === "done") return null
  if (colour === "client") {
    return includePurple ? "Relationship status: not confirmed" : null
  }
  if (!statusLine.recordedStatus) return "Relationship status: not recorded"
  if (statusLine.clientStatus != null) return "Relationship status: different from the client"
  return "Relationship status: needs confirmation"
}

function buildSection5Warnings(input: {
  statusLine: StatusLineModel
  prompts: readonly Section5Prompt[]
  marriedBeforeLine: RelationshipComparisonLineModel | null
  otherPastLine: RelationshipComparisonLineModel | null
  childrenLine: RelationshipComparisonLineModel
  includePurpleStatus: boolean
}): string[] {
  const warnings: string[] = []
  const statusWarning = statusWarningLabel(input.statusLine, input.includePurpleStatus)
  if (statusWarning) warnings.push(statusWarning)
  for (const prompt of input.prompts) {
    warnings.push(prompt.label)
  }
  if (input.marriedBeforeLine?.warningLabel) warnings.push(input.marriedBeforeLine.warningLabel)
  if (input.otherPastLine?.warningLabel) warnings.push(input.otherPastLine.warningLabel)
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
  const marriedBeforeLine = marriedBeforeLineModel({
    suggestions: input.suggestions,
    blocks: input.blocks,
  })
  const otherPastLine = otherPastRelationshipsLineModel({
    suggestions: input.suggestions,
    blocks: input.blocks,
  })
  const childrenLine = childrenLineModel({
    suggestions: input.suggestions,
    blocks: input.blocks,
    people: input.people,
  })
  const prompts = section5YellowPrompts(input)

  const warnings = buildSection5Warnings({
    statusLine,
    prompts,
    marriedBeforeLine,
    otherPastLine,
    childrenLine,
    includePurpleStatus: false,
  })
  const warningsIncludingPurple = buildSection5Warnings({
    statusLine,
    prompts,
    marriedBeforeLine,
    otherPastLine,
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
    statusLine,
    marriedBeforeLine,
    otherPastLine,
    childrenLine,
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
 * Accept purple relationship status, then confirm section 11 (FM-11: warnings never block).
 * Leaves yellow items yellow.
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

/** Placement options for adding a child from the Children comparison line. */
export type PlacementOption = {
  id: string
  label: string
  disabled?: boolean
  note?: string
}

export function childPlacementOptions(input: {
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
  recordedStatus: ClientRelationshipStatusValue
}): PlacementOption[] {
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
