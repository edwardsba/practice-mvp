"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronRight } from "lucide-react"

import { saveRelationshipPersonDraftAction } from "@/app/clients/[client_id]/background/actions"
import { DiscardChangesDialog } from "@/components/client-background/discard-changes-dialog"
import { TextField } from "@/components/client-background/fields"
import {
  InterviewRelationshipComparisonLine,
  InterviewRelationshipStatusLine,
} from "@/components/client-background/interview-relationship-status-line"
import { InterviewUnplacedPeople } from "@/components/client-background/interview-unplaced-people"
import { NewPersonDraftForm } from "@/components/client-background/new-person-draft-form"
import {
  RelationshipPanelShell,
  type PersonDraft,
} from "@/components/client-background/relationship-panel-shared"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import type { PersonListEntry } from "@/lib/assessments/form-lists"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  blockHeadingNeedsStatusAttention,
  placementOptionsForUnplaced,
  section5ConfirmCounts,
  section5UnplacedChildren,
  type PlacementOption,
  type Section5Prompt,
  type UnplacedPersonKind,
  type UnplacedPersonRow,
} from "@/lib/client-background/interview-section-5"
import type { InterviewAnswersJson } from "@/lib/client-background/interview-answers"
import {
  CLIENT_RELATIONSHIP_STATUS_LABELS,
  CLIENT_RELATIONSHIP_STATUSES,
  CURRENT_BLOCK_STATUS_LABELS,
  PREVIOUS_BLOCK_STATUS_LABELS,
  type ClientRelationshipStatus,
  type ClientRelationshipStatusValue,
  type EventRecord,
  type RelationshipBlock,
  type RelationshipBlockAnswers,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { todayDateString } from "@/lib/dates/practice-time"
import {
  clientAnswerOutlineClass,
  clientUnplacedRowClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

type PanelState =
  | { type: "status" }
  | { type: "unplaced"; row: UnplacedPersonRow; preferredPlacementId?: string }
  | { type: "add_to"; blockId: string }
  | { type: "add_partner" }
  | { type: "add_previous_partner" }
  | { type: "add_child" }
  | null

function draftFromSelfReportPerson(entry: PersonListEntry | null | undefined): Partial<PersonDraft> {
  if (!entry) return {}
  const year = Number(todayDateString().slice(0, 4))
  const dob =
    entry.age != null && Number.isFinite(entry.age) ? String(Math.max(1900, year - entry.age)) : ""
  return {
    givenName: entry.firstName?.trim() || "",
    dateOfBirth: dob,
    deceased: entry.passedAway === true,
    healthStatus: entry.passedAway === true ? "deceased" : "",
    dateOfDeath: entry.deathYear != null ? String(entry.deathYear) : "",
    livingSituation:
      entry.livesWith === "yes"
        ? "lives_with_client_full_time"
        : entry.livesWith === "no"
          ? "does_not_live_with_client"
          : "",
  }
}

function selfReportEntryForRow(
  suggestions: ClientBackgroundSuggestions | null | undefined,
  row: UnplacedPersonRow
): PersonListEntry | null {
  if (!suggestions) return null
  const list =
    row.kind === "partner"
      ? suggestions.partnerPeople
      : row.kind === "past"
        ? suggestions.pastPartnerPeople
        : suggestions.childPeople
  return list?.[row.index] ?? null
}

function roleForKind(kind: UnplacedPersonKind): "partner" | "child" {
  return kind === "child" ? "child" : "partner"
}

/**
 * Interview section 5 body (AZ.4 + AZ.4 fix): unplaced names, shared RelationshipTreeSection
 * with the three matching coloured comparison lines (status, past relationships, children),
 * and yellow prompts. Confirm footer stays on the page.
 */
export function InterviewIntimateSection({
  clientId,
  relationships,
  blocks,
  blockAnswers,
  relationshipStatus,
  dateOfBirth,
  events,
  suggestions,
  interviewAnswers,
  confirming = false,
  onRelationships,
  onBlocks,
  onBlockAnswers,
  onRelationshipStatus,
  onInterviewAnswers,
  onSaveStatus,
  onPlacePerson,
  onDeleteUnplaced,
}: {
  clientId: string
  relationships: RelationshipRecord[]
  blocks: RelationshipBlock[]
  blockAnswers: RelationshipBlockAnswers
  relationshipStatus: ClientRelationshipStatusValue
  dateOfBirth: string | null
  events: EventRecord[]
  suggestions: ClientBackgroundSuggestions | null
  interviewAnswers: InterviewAnswersJson
  confirming?: boolean
  onRelationships: (relationships: RelationshipRecord[]) => void
  onBlocks: (blocks: RelationshipBlock[]) => void
  onBlockAnswers: (answers: RelationshipBlockAnswers) => void
  onRelationshipStatus: (status: ClientRelationshipStatusValue) => void
  onInterviewAnswers: (answers: InterviewAnswersJson) => void
  onSaveStatus: (
    status: ClientRelationshipStatusValue
  ) => void | Promise<{ error?: string; answers?: InterviewAnswersJson } | void>
  onPlacePerson: (input: {
    row: UnplacedPersonRow
    draft: PersonDraft
    placementId: string
  }) => void | Promise<{ error?: string; answers?: InterviewAnswersJson } | void>
  onDeleteUnplaced: (
    row: UnplacedPersonRow
  ) => void | Promise<{ error?: string; answers?: InterviewAnswersJson } | void>
}) {
  const counts = useMemo(
    () =>
      section5ConfirmCounts({
        answers: interviewAnswers,
        suggestions,
        recordedStatus: relationshipStatus,
        blocks,
        people: relationships,
      }),
    [interviewAnswers, suggestions, relationshipStatus, blocks, relationships]
  )

  const attentionBlockIds = useMemo(() => {
    const ids = new Set<string>()
    for (const block of blocks) {
      if (blockHeadingNeedsStatusAttention(block)) ids.add(block.relationshipBlockId)
    }
    return ids
  }, [blocks])

  const unplacedChildren = useMemo(
    () => section5UnplacedChildren({ suggestions, answers: interviewAnswers }),
    [suggestions, interviewAnswers]
  )

  const [panel, setPanel] = useState<PanelState>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [statusOther, setStatusOther] = useState(relationshipStatus.relationshipStatusOther)
  const [showOtherInput, setShowOtherInput] = useState(false)
  const [placementValue, setPlacementValue] = useState("")
  const [placementForKey, setPlacementForKey] = useState<string | null>(null)
  const [confirmDeleteRow, setConfirmDeleteRow] = useState<UnplacedPersonRow | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const placementOptions: PlacementOption[] = useMemo(() => {
    if (panel?.type === "unplaced") {
      return placementOptionsForUnplaced({
        kind: panel.row.kind,
        blocks,
        people: relationships,
        recordedStatus: relationshipStatus,
      })
    }
    if (panel?.type === "add_child") {
      return placementOptionsForUnplaced({
        kind: "child",
        blocks,
        people: relationships,
        recordedStatus: relationshipStatus,
      })
    }
    return []
  }, [panel, blocks, relationships, relationshipStatus])

  // Reset placement when opening a different unplaced person or add-child flow (derive during render).
  const placementKey =
    panel?.type === "unplaced"
      ? `${panel.row.fieldKey}:${panel.preferredPlacementId ?? ""}`
      : panel?.type === "add_child"
        ? "add_child"
        : null
  if (placementKey !== placementForKey) {
    setPlacementForKey(placementKey)
    const preferred =
      panel?.type === "unplaced" && panel.preferredPlacementId
        ? placementOptions.find(
            (option) => option.id === panel.preferredPlacementId && !option.disabled
          )
        : undefined
    const firstEnabled = placementOptions.find((option) => !option.disabled)
    setPlacementValue(preferred?.id ?? firstEnabled?.id ?? "")
  }

  useEffect(() => {
    // Portal needs document; hydrate after mount (same pattern as RelationshipTreeSection).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional portal ready flag
    setReady(true)
  }, [])

  useEffect(() => {
    if (!panel) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") requestClosePanel()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // requestClosePanel closes over panel; rebind when panel changes.
  }, [panel])

  function openStatusPanel() {
    setError("")
    setStatusOther(relationshipStatus.relationshipStatusOther)
    setShowOtherInput(
      relationshipStatus.relationshipStatus === "other" ||
        counts.statusLine.clientStatus === "other"
    )
    setPanel({ type: "status" })
  }

  function closePanel() {
    setPanel(null)
    setError("")
    setPlacementValue("")
    setShowOtherInput(false)
    setConfirmDiscard(false)
  }

  function requestClosePanel() {
    if (
      panel?.type === "unplaced" ||
      panel?.type === "add_partner" ||
      panel?.type === "add_previous_partner" ||
      panel?.type === "add_child"
    ) {
      setConfirmDiscard(true)
      return
    }
    closePanel()
  }

  async function selectStatus(status: ClientRelationshipStatus) {
    setError("")
    if (status === "other" && !statusOther.trim()) {
      setShowOtherInput(true)
      setError("Enter the other relationship status.")
      return
    }
    setBusy(true)
    try {
      const next: ClientRelationshipStatusValue = {
        relationshipStatus: status,
        relationshipStatusOther: status === "other" ? statusOther.trim() : "",
      }
      const result = await onSaveStatus(next)
      if (result && "error" in result && result.error) {
        setError(result.error)
        return
      }
      if (result && "answers" in result && result.answers) onInterviewAnswers(result.answers)
      onRelationshipStatus(next)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  async function placeUnplaced(draft: PersonDraft) {
    if (panel?.type !== "unplaced") return
    if (!placementValue) {
      setError("Choose a relationship.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const result = await onPlacePerson({
        row: panel.row,
        draft,
        placementId: placementValue,
      })
      if (result && "error" in result && result.error) {
        setError(result.error)
        return
      }
      if (result && "answers" in result && result.answers) onInterviewAnswers(result.answers)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  async function deleteUnplaced(row: UnplacedPersonRow) {
    setBusy(true)
    setError("")
    try {
      const result = await onDeleteUnplaced(row)
      if (result && "error" in result && result.error) {
        setError(result.error)
        return
      }
      if (result && "answers" in result && result.answers) onInterviewAnswers(result.answers)
      setConfirmDeleteRow(null)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  async function createPartnerFromPrompt(
    draft: PersonDraft,
    kind: "client_current" | "client_previous"
  ) {
    setBusy(true)
    setError("")
    try {
      const effectiveStatus =
        relationshipStatus.relationshipStatus || counts.statusLine.clientStatus || ""
      const effectiveOther =
        effectiveStatus === "other"
          ? relationshipStatus.relationshipStatusOther ||
            suggestions?.relationshipStatus?.apply.relationshipStatusOther ||
            ""
          : ""
      const result = await saveRelationshipPersonDraftAction(clientId, {
        kind,
        block:
          kind === "client_current" && effectiveStatus
            ? { status: effectiveStatus, statusDetail: effectiveOther }
            : undefined,
        person: {
          givenName: draft.givenName,
          sex: draft.sex,
          dateOfBirth: draft.dateOfBirth,
          blockRole: "partner",
          blockRoleType: draft.blockRoleType,
          livingSituation: draft.livingSituation,
          healthStatus: draft.healthStatus,
          deceased: draft.deceased,
          dateOfDeath: draft.dateOfDeath,
          supportive: draft.supportive,
          conflict: draft.conflict,
          qualityOfRelationship: draft.qualityOfRelationship,
          dependency: draft.dependency,
          notKnown: draft.notKnown,
        },
      })
      if (!result || ("error" in result && result.error)) {
        setError((result && "error" in result && result.error) || "Could not save.")
        return
      }
      applyDraftResult(result)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  function applyDraftResult(result: unknown) {
    if (!result || typeof result !== "object") return
    const row = result as {
      relationships?: RelationshipRecord[]
      blocks?: RelationshipBlock[]
      blockAnswers?: RelationshipBlockAnswers
    }
    if (row.relationships) onRelationships(row.relationships)
    if (row.blocks) onBlocks(row.blocks)
    if (row.blockAnswers) onBlockAnswers(row.blockAnswers)
  }

  async function createChildFromPrompt(draft: PersonDraft) {
    if (!placementValue) {
      setError("Choose a relationship.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const target = placementValue.startsWith("block:")
        ? { relationshipBlockId: placementValue.slice("block:".length) }
        : { kind: "client_other_children" as const }
      const result = await saveRelationshipPersonDraftAction(clientId, {
        ...target,
        person: {
          givenName: draft.givenName,
          sex: draft.sex,
          dateOfBirth: draft.dateOfBirth,
          blockRole: "child",
          blockRoleType: draft.blockRoleType,
          livingSituation: draft.livingSituation,
          healthStatus: draft.healthStatus,
          deceased: draft.deceased,
          dateOfDeath: draft.dateOfDeath,
          supportive: draft.supportive,
          conflict: draft.conflict,
          qualityOfRelationship: draft.qualityOfRelationship,
          dependency: draft.dependency,
          notKnown: draft.notKnown,
        },
      })
      if (!result || ("error" in result && result.error)) {
        setError((result && "error" in result && result.error) || "Could not save.")
        return
      }
      applyDraftResult(result)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  async function addPersonToBlock(draft: PersonDraft, blockId: string, role: "partner" | "child") {
    setBusy(true)
    setError("")
    try {
      const result = await saveRelationshipPersonDraftAction(clientId, {
        relationshipBlockId: blockId,
        person: {
          givenName: draft.givenName,
          sex: draft.sex,
          dateOfBirth: draft.dateOfBirth,
          blockRole: role,
          blockRoleType: draft.blockRoleType,
          livingSituation: draft.livingSituation,
          healthStatus: draft.healthStatus,
          deceased: draft.deceased,
          dateOfDeath: draft.dateOfDeath,
          supportive: draft.supportive,
          conflict: draft.conflict,
          qualityOfRelationship: draft.qualityOfRelationship,
          dependency: draft.dependency,
          notKnown: draft.notKnown,
        },
      })
      if (!result || ("error" in result && result.error)) {
        setError((result && "error" in result && result.error) || "Could not save.")
        return
      }
      applyDraftResult(result)
      closePanel()
    } finally {
      setBusy(false)
    }
  }

  function promptAction(prompt: Section5Prompt) {
    if (prompt.id === "partner_needed") setPanel({ type: "add_partner" })
    else if (prompt.id === "former_partner_needed") setPanel({ type: "add_previous_partner" })
  }

  const currentYellowPrompts = counts.prompts.filter(
    (
      prompt
    ): prompt is Extract<
      Section5Prompt,
      { id: "partner_needed" } | { id: "former_partner_needed" }
    > => prompt.id === "partner_needed" || prompt.id === "former_partner_needed"
  )

  const addToBlock =
    panel?.type === "add_to"
      ? blocks.find((block) => block.relationshipBlockId === panel.blockId)
      : undefined
  const addToHasPartner =
    panel?.type === "add_to" &&
    relationships.some(
      (person) => person.relationshipBlockId === panel.blockId && person.blockRole === "partner"
    )

  const unplacedPrefill =
    panel?.type === "unplaced"
      ? draftFromSelfReportPerson(selfReportEntryForRow(suggestions, panel.row))
      : undefined

  const panelShell = panelShellFor(panel, addToBlock, relationships)

  return (
    <div className="space-y-4">
      <InterviewUnplacedPeople
        rows={counts.unplaced}
        onSelect={(row) => {
          setError("")
          setPanel({ type: "unplaced", row })
        }}
      />

      <RelationshipTreeSection
        clientId={clientId}
        relationships={relationships}
        blocks={blocks}
        blockAnswers={blockAnswers}
        relationshipStatus={relationshipStatus}
        dateOfBirth={dateOfBirth}
        events={events}
        cards="partners"
        hideClientStatusRow
        hidePartnersCardChrome
        hideCurrentSectionAdd
        forcePreviousSection
        attentionBlockIds={attentionBlockIds}
        onBlockAddRequest={(blockId) => {
          setError("")
          setPanel({ type: "add_to", blockId })
        }}
        onRelationships={onRelationships}
        onBlocks={onBlocks}
        onBlockAnswers={onBlockAnswers}
        renderAfterCurrentHeading={
          <InterviewRelationshipStatusLine
            model={counts.statusLine}
            busy={busy || confirming}
            onClick={openStatusPanel}
          />
        }
        renderAfterCurrentSection={
          currentYellowPrompts.length > 0 ? (
            <div className="space-y-2">
              {currentYellowPrompts.map((prompt) => (
                <YellowPrompt
                  key={prompt.id}
                  label={prompt.label}
                  actionLabel={prompt.id === "partner_needed" ? "Add partner" : "Add"}
                  onAction={() => promptAction(prompt)}
                />
              ))}
            </div>
          ) : null
        }
        renderBeforePreviousBlocks={
          <InterviewRelationshipComparisonLine
            label="Past relationships"
            model={counts.pastLine}
            busy={busy || confirming}
          />
        }
      />

      <InterviewRelationshipComparisonLine
        label="Children"
        model={counts.childrenLine}
        busy={busy || confirming}
        actionLabel="Add child"
        onAction={() => {
          setError("")
          setPanel({ type: "add_child" })
        }}
      />

      {ready && panel
        ? createPortal(
            <RelationshipPanelShell
              ariaLabel={panelShell.ariaLabel}
              title={panelShell.title}
              summary={panelShell.summary}
              onDismiss={requestClosePanel}
            >
              {panel.type === "status" ? (
                <StatusPickerPanel
                  recorded={relationshipStatus}
                  clientStatus={counts.statusLine.clientStatus}
                  clientOther={suggestions?.relationshipStatus?.apply.relationshipStatusOther ?? ""}
                  otherDetail={statusOther}
                  showOtherInput={showOtherInput}
                  onOtherDetail={setStatusOther}
                  busy={busy}
                  error={error}
                  onSelect={(status) => void selectStatus(status)}
                />
              ) : panel.type === "unplaced" ? (
                <NewPersonDraftForm
                  key={panel.row.fieldKey}
                  block={null}
                  people={relationships}
                  role={roleForKind(panel.row.kind)}
                  error={error || null}
                  saving={busy}
                  initialDraft={unplacedPrefill}
                  placementOptions={placementOptions}
                  placementValue={placementValue}
                  onPlacementChange={setPlacementValue}
                  hideContextStrip
                  onDelete={() => setConfirmDeleteRow(panel.row)}
                  onSave={(draft) => void placeUnplaced(draft)}
                  onCancel={closePanel}
                />
              ) : panel.type === "add_to" && addToBlock ? (
                <AddToBlockPanel
                  block={addToBlock}
                  hasPartner={addToHasPartner}
                  unplacedChildren={unplacedChildren}
                  people={relationships}
                  error={error}
                  busy={busy}
                  onSavePartner={(draft) => void addPersonToBlock(draft, panel.blockId, "partner")}
                  onPlaceChild={(row) => {
                    setPanel({
                      type: "unplaced",
                      row,
                      preferredPlacementId: `block:${panel.blockId}`,
                    })
                  }}
                  onNewChild={(draft) => void addPersonToBlock(draft, panel.blockId, "child")}
                  onCancel={closePanel}
                />
              ) : panel.type === "add_partner" ? (
                <NewPersonDraftForm
                  block={null}
                  people={relationships}
                  role="partner"
                  error={error || null}
                  saving={busy}
                  contextLine="Adding a partner to the current relationship"
                  onSave={(draft) => void createPartnerFromPrompt(draft, "client_current")}
                  onCancel={closePanel}
                />
              ) : panel.type === "add_previous_partner" ? (
                <NewPersonDraftForm
                  block={null}
                  people={relationships}
                  role="partner"
                  error={error || null}
                  saving={busy}
                  contextLine="Adding a former partner"
                  onSave={(draft) => void createPartnerFromPrompt(draft, "client_previous")}
                  onCancel={closePanel}
                />
              ) : panel.type === "add_child" ? (
                <NewPersonDraftForm
                  key="add-child-from-line"
                  block={null}
                  people={relationships}
                  role="child"
                  error={error || null}
                  saving={busy}
                  placementOptions={placementOptions}
                  placementValue={placementValue}
                  onPlacementChange={setPlacementValue}
                  hideContextStrip
                  onSave={(draft) => void createChildFromPrompt(draft)}
                  onCancel={closePanel}
                />
              ) : null}
            </RelationshipPanelShell>,
            document.body
          )
        : null}

      <DiscardChangesDialog
        open={confirmDiscard}
        onKeepEditing={() => setConfirmDiscard(false)}
        onDiscard={() => {
          setConfirmDiscard(false)
          closePanel()
        }}
      />
      <ConfirmDialog
        open={confirmDeleteRow != null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteRow(null)
        }}
        title={
          confirmDeleteRow
            ? `Delete ${confirmDeleteRow.name} from this list?`
            : "Delete from this list?"
        }
        description="They stay on the self-report, but won't be listed as unplaced here."
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteRow) void deleteUnplaced(confirmDeleteRow)
        }}
      />
    </div>
  )
}

function addToBlockTitle(block: RelationshipBlock, people: RelationshipRecord[]): string {
  const status =
    (block.status &&
      (block.status in CURRENT_BLOCK_STATUS_LABELS
        ? CURRENT_BLOCK_STATUS_LABELS[block.status as keyof typeof CURRENT_BLOCK_STATUS_LABELS]
        : block.status in PREVIOUS_BLOCK_STATUS_LABELS
          ? PREVIOUS_BLOCK_STATUS_LABELS[block.status as keyof typeof PREVIOUS_BLOCK_STATUS_LABELS]
          : "")) ||
    "Relationship"
  const partner = people
    .filter(
      (person) => person.relationshipBlockId === block.relationshipBlockId && person.blockRole === "partner"
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)[0]
  const name = partner?.givenName.trim()
  return name ? `Add to ${status} (${name})` : `Add to ${status}`
}

function panelShellFor(
  panel: PanelState,
  addToBlock: RelationshipBlock | undefined,
  people: RelationshipRecord[] = []
): { ariaLabel: string; title: string; summary?: string } {
  if (!panel) return { ariaLabel: "Panel", title: "Panel" }
  if (panel.type === "status") {
    return { ariaLabel: "Relationship status", title: "Relationship status" }
  }
  if (panel.type === "unplaced") {
    return { ariaLabel: panel.row.rowLabel, title: panel.row.rowLabel }
  }
  if (panel.type === "add_to") {
    const title = addToBlock ? addToBlockTitle(addToBlock, people) : "Add"
    return { ariaLabel: title, title }
  }
  if (panel.type === "add_partner") return { ariaLabel: "New partner", title: "New partner" }
  if (panel.type === "add_previous_partner") {
    return { ariaLabel: "Former partner", title: "Former partner" }
  }
  return { ariaLabel: "New child", title: "New child" }
}

function YellowPrompt({
  label,
  actionLabel,
  onAction,
}: {
  label: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-3 py-2",
        statusColours.attention.soft
      )}
    >
      <p className="min-w-0 flex-1 text-sm font-medium">{label}</p>
      <Button type="button" variant="outline" className="min-h-10" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  )
}

function StatusPickerPanel({
  recorded,
  clientStatus,
  clientOther,
  otherDetail,
  showOtherInput,
  onOtherDetail,
  busy,
  error,
  onSelect,
}: {
  recorded: ClientRelationshipStatusValue
  clientStatus: ClientRelationshipStatus | null
  clientOther: string
  otherDetail: string
  showOtherInput: boolean
  onOtherDetail: (value: string) => void
  busy: boolean
  error: string
  onSelect: (status: ClientRelationshipStatus) => void
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        <p className="text-sm text-muted-foreground">Tap the right status to confirm it.</p>
        <ul className="space-y-2">
          {CLIENT_RELATIONSHIP_STATUSES.map((status) => {
            const selected = recorded.relationshipStatus === status
            const isClient = clientStatus === status
            return (
              <li key={status}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSelect(status)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm",
                    selected
                      ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
                      : "border border-input bg-background hover:bg-muted",
                    isClient && !selected && clientAnswerOutlineClass
                  )}
                >
                  <span className="font-medium">{CLIENT_RELATIONSHIP_STATUS_LABELS[status]}</span>
                  {isClient ? <span className="text-xs opacity-80">Client</span> : null}
                </button>
              </li>
            )
          })}
        </ul>
        {showOtherInput ? (
          <TextField
            id="relationship-status-other"
            label="Other relationship status"
            value={otherDetail}
            onChange={onOtherDetail}
            hint={
              clientStatus === "other" && clientOther ? `Client: ${clientOther}` : undefined
            }
          />
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </div>
  )
}

function AddToBlockPanel({
  block,
  hasPartner,
  unplacedChildren,
  people,
  error,
  busy,
  onSavePartner,
  onPlaceChild,
  onNewChild,
  onCancel,
}: {
  block: RelationshipBlock
  hasPartner: boolean
  unplacedChildren: UnplacedPersonRow[]
  people: RelationshipRecord[]
  error: string
  busy: boolean
  onSavePartner: (draft: PersonDraft) => void
  onPlaceChild: (row: UnplacedPersonRow) => void
  onNewChild: (draft: PersonDraft) => void
  onCancel: () => void
}) {
  const [mode, setMode] = useState<"menu" | "new_child" | "new_partner">("menu")

  if (mode === "new_partner") {
    return (
      <NewPersonDraftForm
        block={block}
        people={people}
        role="partner"
        error={error || null}
        saving={busy}
        onSave={(draft) => onSavePartner(draft)}
        onCancel={() => setMode("menu")}
      />
    )
  }

  if (mode === "new_child") {
    return (
      <NewPersonDraftForm
        block={block}
        people={people}
        role="child"
        error={error || null}
        saving={busy}
        onSave={(draft) => onNewChild(draft)}
        onCancel={() => setMode("menu")}
      />
    )
  }

  const partnerName = people
    .filter(
      (person) => person.relationshipBlockId === block.relationshipBlockId && person.blockRole === "partner"
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)[0]
    ?.givenName.trim()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {!hasPartner ? (
          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between rounded-md border px-3 text-sm font-medium"
            disabled={busy}
            onClick={() => setMode("new_partner")}
          >
            Partner
            <ChevronRight className="size-5 opacity-70" aria-hidden />
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">
            {partnerName
              ? `${partnerName} is already the partner for this relationship.`
              : "A partner is already recorded for this relationship."}{" "}
            Children already in a relationship aren&apos;t listed.
          </p>
        )}
        {unplacedChildren.length > 0 ? (
          <div className={cn("space-y-2 p-3", statusColours.client.soft)}>
            <p className="text-sm font-semibold">Child: from the self-report, not placed yet</p>
            <ul className="space-y-2">
              {unplacedChildren.map((row) => (
                <li key={row.fieldKey}>
                  <button
                    type="button"
                    className={clientUnplacedRowClass}
                    disabled={busy}
                    onClick={() => onPlaceChild(row)}
                  >
                    <span className="min-w-0 flex-1">{row.name}</span>
                    <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="text-center text-sm text-muted-foreground">Or</p>
        <button
          type="button"
          className="flex min-h-12 w-full items-center justify-between rounded-md border px-3 text-sm font-medium"
          disabled={busy}
          onClick={() => setMode("new_child")}
        >
          New child
          <ChevronRight className="size-5 opacity-70" aria-hidden />
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
      <div className="border-t p-4">
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
