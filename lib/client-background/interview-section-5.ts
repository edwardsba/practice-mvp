/**
 * Interview section 5 (Intimate relationships and children) — AZ.4.
 * Pure helpers: status line, unplaced names, yellow prompts, Confirm counts.
 */

import type { PersonListEntry } from "@/lib/assessments/form-lists"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  clearClientDecision,
  confirmSectionAnswers,
  INTERVIEW_SECTIONS,
  setClientDecision,
  setItemAnswer,
  type InterviewAnswersJson,
  type InterviewClientDecision,
} from "@/lib/client-background/interview-answers"
import {
  ynLineModel,
  ynRecordedFromStored,
  type YnClientSource,
  type YnLineModel,
  type YnLineTone,
} from "@/lib/client-background/interview-yn-line"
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

const SECTION_5 = INTERVIEW_SECTIONS.find((section) => section.number === 5)!

export const RELATIONSHIP_STATUS_FIELD_KEY = "relationships.status"
export const S5_PREVIOUS_FIELD_KEY = "relationships.s5_previous"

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
  /** Recorded status label, or "Not recorded". */
  recordedLabel: string
  /** "Client: …" line, or null when the client didn't answer. */
  clientLine: string | null
  /** Hint under the client line when purple. */
  tapHint: string | null
  needsAnswer: boolean
  isClientChange: boolean
  clientStatus: ClientRelationshipStatus | null
  recordedStatus: ClientRelationshipStatus | ""
}

export type Section5Prompt =
  | { id: "partner_needed"; label: string; action: "add_partner" }
  | { id: "former_partner_needed"; label: string; action: "add_previous" }
  | { id: "previous_status_missing"; label: string; blockId: string }
  | { id: "children_warning"; label: string; action: "add_child" }

export type Section5ConfirmCounts = {
  unanswered: number
  clientChanges: number
  unplacedCount: number
  questionCount: number
  helperLabel: string | null
  statusLine: StatusLineModel
  previousLine: YnLineModel
  unplaced: UnplacedPersonRow[]
  prompts: Section5Prompt[]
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

function clientStatusSource(
  suggestions: ClientBackgroundSuggestions | null | undefined
): {
  source: YnClientSource
  status: ClientRelationshipStatus | null
  other: string
} {
  if (!suggestions) return { source: { kind: "no_self_report" }, status: null, other: "" }
  const row = suggestions.relationshipStatus
  if (!row) return { source: { kind: "not_in_self_report" }, status: null, other: "" }
  const apply = row.apply
  const status = (apply.relationshipStatus || "") as ClientRelationshipStatus | ""
  if (!status) return { source: { kind: "blank" }, status: null, other: "" }
  return {
    source: { kind: "yes" },
    status: status as ClientRelationshipStatus,
    other: apply.relationshipStatusOther ?? "",
  }
}

/**
 * FM-9 colours for the relationship status line.
 * Recorded value is the client's relationshipStatus on file; confirmed via
 * clientDecisions[relationships.status] when the practitioner chose in-session.
 */
export function relationshipStatusLineModel(input: {
  recorded: ClientRelationshipStatusValue
  suggestions: ClientBackgroundSuggestions | null | undefined
  answers: InterviewAnswersJson
}): StatusLineModel {
  const { source, status: clientStatus, other: clientOther } = clientStatusSource(input.suggestions)
  const recordedStatus = (input.recorded.relationshipStatus || "") as ClientRelationshipStatus | ""
  const recordedOther = input.recorded.relationshipStatusOther ?? ""
  const decision = input.answers.clientDecisions?.[RELATIONSHIP_STATUS_FIELD_KEY]
  const confirmed = decision?.choice === "used" || decision?.choice === "kept"

  const recordedLabel = statusLabel(recordedStatus, recordedOther)
  const clientLabel =
    clientStatus != null ? statusLabel(clientStatus, clientOther) : null
  const clientLine = clientLabel ? `Client: ${clientLabel}` : null

  const recordedEmpty = !recordedStatus
  const matchesClient =
    clientStatus != null &&
    recordedStatus === clientStatus &&
    (clientStatus !== "other" || recordedOther.trim() === clientOther.trim())

  // Practitioner chose in this interview → green.
  if (confirmed && !recordedEmpty) {
    return {
      tone: "done",
      recordedLabel,
      clientLine,
      tapHint: null,
      needsAnswer: false,
      isClientChange: false,
      clientStatus,
      recordedStatus,
    }
  }

  // Matches the client → green.
  if (matchesClient) {
    return {
      tone: "done",
      recordedLabel,
      clientLine,
      tapHint: null,
      needsAnswer: false,
      isClientChange: false,
      clientStatus,
      recordedStatus,
    }
  }

  // Client answered, nothing recorded → purple.
  if (clientStatus != null && recordedEmpty) {
    return {
      tone: "client",
      recordedLabel: clientLabel ?? "Not recorded",
      clientLine: clientLine ? `${clientLine} · tap to confirm or change` : null,
      tapHint: null,
      needsAnswer: false,
      isClientChange: true,
      clientStatus,
      recordedStatus,
    }
  }

  // Differ and not confirmed → yellow.
  if (clientStatus != null && !recordedEmpty && !matchesClient && !confirmed) {
    return {
      tone: "attention",
      recordedLabel,
      clientLine,
      tapHint: null,
      needsAnswer: true,
      isClientChange: false,
      clientStatus,
      recordedStatus,
    }
  }

  // No client answer / no self-report, and nothing recorded → yellow.
  if (recordedEmpty) {
    return {
      tone: "attention",
      recordedLabel: "Not recorded",
      clientLine:
        source.kind === "no_self_report"
          ? "No self-report"
          : source.kind === "not_in_self_report"
            ? "Not in the self-report"
            : "Client: not answered",
      tapHint: null,
      needsAnswer: true,
      isClientChange: false,
      clientStatus: null,
      recordedStatus,
    }
  }

  // File has a status but client didn't / not confirmed → yellow until tapped.
  return {
    tone: "attention",
    recordedLabel,
    clientLine,
    tapHint: null,
    needsAnswer: true,
    isClientChange: false,
    clientStatus,
    recordedStatus,
  }
}

function pastRelationshipsSource(
  suggestions: ClientBackgroundSuggestions | null | undefined
): YnClientSource {
  if (!suggestions) return { kind: "no_self_report" }
  const row = suggestions.hasPastRelationships
  if (!row) return { kind: "not_in_self_report" }
  return row.source
}

export function section5PreviousYnModel(
  answers: InterviewAnswersJson,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  hasPreviousBlocks: boolean
): YnLineModel {
  const answer = answers.items.s5_previous
  const recorded = ynRecordedFromStored(answer?.value)
  const confirmed = Boolean(answer?.confirmed)
  return ynLineModel({
    source: pastRelationshipsSource(suggestions),
    recorded,
    confirmed,
    hasEntries: hasPreviousBlocks,
  })
}

function decisionSettled(decision: InterviewClientDecision | null | undefined): boolean {
  return decision?.choice === "used" || decision?.choice === "kept"
}

/**
 * Self-report people not yet placed or deleted.
 * Same name already in the tree still stays listed until a decision is recorded
 * (Ben: names already in the tree with the same name stay unplaced until placed or deleted).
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
    const name = personListDisplayName(entry)
    if (!name || name === "Unnamed") return
    const fieldKey = personFieldKey("partner", index)
    const decision = decisions[fieldKey] ?? null
    rows.push({
      kind: "partner",
      index,
      name,
      fieldKey,
      decision,
      settled: decisionSettled(decision),
      rowLabel: rowLabelFor("partner", name),
    })
  })

  const past = suggestions.pastPartnerPeople ?? []
  past.forEach((entry, index) => {
    const name = personListDisplayName(entry)
    if (!name || name === "Unnamed") return
    const fieldKey = personFieldKey("past", index)
    const decision = decisions[fieldKey] ?? null
    rows.push({
      kind: "past",
      index,
      name,
      fieldKey,
      decision,
      settled: decisionSettled(decision),
      rowLabel: rowLabelFor("past", name),
    })
  })

  const children = suggestions.childPeople ?? []
  children.forEach((entry, index) => {
    const name = personListDisplayName(entry)
    if (!name || name === "Unnamed") return
    const fieldKey = personFieldKey("child", index)
    const decision = decisions[fieldKey] ?? null
    rows.push({
      kind: "child",
      index,
      name,
      fieldKey,
      decision,
      settled: decisionSettled(decision),
      rowLabel: rowLabelFor("child", name),
    })
  })

  return rows.filter((row) => !row.settled)
}

/** Unplaced children only — for ⊕ → Child list. */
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
      person.relationshipBlockId &&
      currentIds.has(person.relationshipBlockId) &&
      person.blockRole === "partner"
  )
}

function hasPreviousBlock(blocks: readonly RelationshipBlock[]): boolean {
  return blocks.some((block) => block.kind === "client_previous")
}

function hasAnyChild(
  blocks: readonly RelationshipBlock[],
  people: readonly RelationshipRecord[]
): boolean {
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
  return people.some(
    (person) =>
      person.blockRole === "child" &&
      person.relationshipBlockId &&
      intimateIds.has(person.relationshipBlockId)
  )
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
}): string {
  const recorded = input.recordedStatus.relationshipStatus || ""
  if (recorded) return recorded
  const line = relationshipStatusLineModel({
    recorded: input.recordedStatus,
    suggestions: input.suggestions,
    answers: input.answers,
  })
  return line.clientStatus ?? ""
}

/**
 * Yellow prompts for section 5 (partner needed, former partner, how it ended, children).
 * Unplaced children suppress the children warning (the unplaced panel is the flag).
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
  const unplaced = section5UnplacedPeople({
    suggestions: input.suggestions,
    answers: input.answers,
  })
  const unplacedChildren = unplaced.filter((row) => row.kind === "child")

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
      label: "Tap to set how it ended",
      blockId: block.relationshipBlockId,
    })
  }

  const hasChildren = input.suggestions?.hasChildren
  const childrenSource = hasChildren?.source
  const noChildRecorded = !hasAnyChild(input.blocks, input.people)
  if (noChildRecorded && unplacedChildren.length === 0) {
    if (childrenSource?.kind === "yes") {
      prompts.push({
        id: "children_warning",
        label: "The client said they have children. None recorded.",
        action: "add_child",
      })
    } else if (childrenSource?.kind === "in_person") {
      prompts.push({
        id: "children_warning",
        label: "The client wants to talk about children in person.",
        action: "add_child",
      })
    }
  }

  return prompts
}

export function section5ConfirmHelperLabel(unplacedCount: number, questionCount: number): string | null {
  if (unplacedCount <= 0 && questionCount <= 0) return null
  const place =
    unplacedCount <= 0
      ? null
      : unplacedCount === 1
        ? "Place 1 person"
        : `Place ${unplacedCount} people`
  const answer =
    questionCount <= 0
      ? null
      : questionCount === 1
        ? "answer 1 question first"
        : `answer ${questionCount} questions first`
  if (place && answer) return `${place} and ${answer}`
  if (place) return `${place} first`
  return answer ? answer.charAt(0).toUpperCase() + answer.slice(1) : null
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
  })
  const previousBlocks = hasPreviousBlock(input.blocks)
  const previousLine = section5PreviousYnModel(input.answers, input.suggestions, previousBlocks)
  const unplaced = section5UnplacedPeople({
    suggestions: input.suggestions,
    answers: input.answers,
  })
  const prompts = section5YellowPrompts(input)

  const unplacedCount = unplaced.length
  const questionCount =
    (statusLine.needsAnswer ? 1 : 0) +
    (previousLine.needsAnswer ? 1 : 0) +
    prompts.length
  const unanswered = unplacedCount + questionCount
  const clientChanges =
    (statusLine.isClientChange ? 1 : 0) + (previousLine.isClientChange ? 1 : 0)

  const waitingFieldKeys: string[] = []
  if (statusLine.isClientChange) waitingFieldKeys.push(RELATIONSHIP_STATUS_FIELD_KEY)
  if (previousLine.isClientChange) waitingFieldKeys.push(S5_PREVIOUS_FIELD_KEY)

  return {
    unanswered,
    clientChanges,
    unplacedCount,
    questionCount,
    helperLabel: section5ConfirmHelperLabel(unplacedCount, questionCount),
    statusLine,
    previousLine,
    unplaced,
    prompts,
    waitingFieldKeys,
  }
}

/** Before Confirm: previous blocks force s5_previous = yes (confirmed). */
export function settleSection5PreviousAsYes(
  answers: InterviewAnswersJson,
  hasPreviousBlocks: boolean
): InterviewAnswersJson {
  if (!hasPreviousBlocks) return answers
  const existing = answers.items.s5_previous
  if (existing?.value === "yes" && existing.confirmed) return answers
  return setItemAnswer(answers, "s5_previous", "yes")
}

export type AcceptSection5Result =
  | { ok: true; answers: InterviewAnswersJson; applyStatus: ClientRelationshipStatusValue | null }
  | { ok: false; error: string }

/**
 * Accept purple status + previous Yes/No only. Never places or deletes names.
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
  const settled = settleSection5PreviousAsYes(input.answers, hasPreviousBlock(input.blocks))
  const counts = section5ConfirmCounts({
    answers: settled,
    suggestions: input.suggestions,
    recordedStatus: input.recordedStatus,
    blocks: input.blocks,
    people: input.people,
  })
  if (counts.unanswered > 0) {
    return {
      ok: false,
      error: counts.helperLabel ?? `Answer ${counts.unanswered} questions first`,
    }
  }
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

  let answers = settled
  let applyStatus: ClientRelationshipStatusValue | null = null

  if (waiting.includes(RELATIONSHIP_STATUS_FIELD_KEY) && input.suggestions?.relationshipStatus) {
    const apply = input.suggestions.relationshipStatus.apply
    applyStatus = {
      relationshipStatus: (apply.relationshipStatus || "") as ClientRelationshipStatus | "",
      relationshipStatusOther: apply.relationshipStatusOther ?? "",
    }
    answers = setClientDecision(answers, RELATIONSHIP_STATUS_FIELD_KEY, "used", input.at)
  }

  if (waiting.includes(S5_PREVIOUS_FIELD_KEY)) {
    const clientYesNo = counts.previousLine.clientYesNo
    if (clientYesNo == null) {
      return { ok: false, error: "The client's answers waiting in this section have changed. Reload the page and try again." }
    }
    answers = setItemAnswer(answers, "s5_previous", clientYesNo)
    answers = setClientDecision(answers, S5_PREVIOUS_FIELD_KEY, "used", input.at)
  }

  const confirmed = confirmSectionAnswers(answers, 5, {}, [], input.at)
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
