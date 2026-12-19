"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { ChevronRight } from "lucide-react"

import {
  deleteRelationshipBlockAction,
  moveBlockMemberAction,
  saveRelationshipPersonDraftAction,
  saveWhoRaisedYouAction,
  updateBlockMemberAction,
  updateRelationshipBlockAction,
} from "@/app/clients/[client_id]/background/actions"
import {
  SelectField,
  TextField,
} from "@/components/client-background/fields"
import { FlexibleDateField, FlexibleRangeField } from "@/components/shared/date-fields"
import { isFlexibleRangeValid } from "@/lib/dates/range"
import { NewPersonDraftForm } from "@/components/client-background/new-person-draft-form"
import {
  BlockFields,
  PersonFields,
  RelationshipPanelShell,
  draftFromPerson,
  personFromDraft,
  type PersonDraft,
} from "@/components/client-background/relationship-panel-shared"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import { TreeLineRow } from "@/components/client-background/tree-add-control"
import {
  TreeBranch,
  treeLayer2MetaClassName,
  treeLayer2TitleClassName,
  treeLayer3AvatarClassName,
  treeLayer3MetaClassName,
  treeLayer3TitleClassName,
} from "@/components/client-background/tree-levels"
import { SidePanel } from "@/components/shared/side-panel"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  BIOLOGICAL_PARENTS_STATUS_OPTIONS,
  WHO_RAISED_YOU_OPTIONS,
  caregiverPlacementOptions,
  caregiverUnplacedPeople,
  formatWhoRaisedYouSummary,
  parentOtherStatusNeedsCheck,
  whoRaisedYouFromBlocks,
  type WhoRaisedYouArrangementDraft,
  type WhoRaisedYouValue,
} from "@/lib/client-background/interview-section-12"
import { addChoicesForBlockKind } from "@/lib/client-background/tree-add"
import {
  arrangementTypeLabel,
  type ArrangementType,
  type BlockRole,
  type ClientRelationshipStatusValue,
  type EventRecord,
  type RelationshipBlock,
  type RelationshipBlockAnswers,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { todayDateString } from "@/lib/dates/practice-time"
import { personAge } from "@/lib/reports/background-report-prose"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

type EditorStateResult = {
  error?: string
  relationships?: RelationshipRecord[]
  blocks?: RelationshipBlock[]
  blockAnswers?: RelationshipBlockAnswers
  relationshipStatus?: { relationshipStatus: string; relationshipStatusOther: string }
}

type ActivePanel =
  | { type: "who_raised_you" }
  | { type: "bio_status"; block: RelationshipBlock }
  | { type: "arrangement_edit"; block: RelationshipBlock }
  | { type: "arrangement_add_person"; block: RelationshipBlock; role: "caregiver" | "sibling" }
  | { type: "arrangement_edit_person"; person: RelationshipRecord; block: RelationshipBlock }
  | { type: "place_unplaced"; person: RelationshipRecord }
  | null

function yearOnly(value: string): string {
  return /^(\d{4})/.exec(value.trim())?.[1] ?? ""
}

function yearSpan(startedOn: string, endedOn: string): string {
  const start = yearOnly(startedOn)
  const end = yearOnly(endedOn)
  if (start && end) return `${start}–${end}`
  if (start) return `from ${start}`
  if (end) return `until ${end}`
  return ""
}

/**
 * Shared Section 12 ("Primary caregivers and siblings") used by BOTH the
 * Background interview and the Client Background page (IV-2, Round BR.3).
 *
 * - No client lines (purple / green / yellow self-report comparisons).
 * - "Who raised you" neutral multi-choice line + caregiver arrangement tree entries.
 * - Biological parents status tap list (includes Unknown) + Mother/Father + Siblings via ⊕.
 * - Mother's & Father's other relationships via shared RelationshipTreeSection, flagging
 *   ended status on a current relationship as yellow "Status to check · tap to change".
 * - Unplaced people shown as yellow rows at top of section ("{name} · not placed · tap to place").
 * - No Save section / Discard / Nothing to record; every edit saves through its form's Save.
 */
export function CaregiversSection({
  clientId,
  clientName = "Client",
  relationships,
  blocks,
  blockAnswers,
  relationshipStatus,
  dateOfBirth,
  events,
  onRelationships,
  onBlocks,
  onBlockAnswers,
}: {
  clientId: string
  clientName?: string
  relationships: RelationshipRecord[]
  blocks: RelationshipBlock[]
  blockAnswers: RelationshipBlockAnswers
  relationshipStatus: ClientRelationshipStatusValue
  dateOfBirth: string | null
  events: EventRecord[]
  onRelationships?: (next: RelationshipRecord[]) => void
  onBlocks?: (next: RelationshipBlock[]) => void
  onBlockAnswers?: (next: RelationshipBlockAnswers) => void
}) {
  const router = useRouter()
  const [panel, setPanel] = useState<ActivePanel>(null)

  const bioBlock = useMemo(
    () => blocks.find((block) => block.kind === "biological_parents") ?? null,
    [blocks]
  )
  const arrangements = useMemo(
    () =>
      blocks
        .filter((block) => block.kind === "caregiver_arrangement")
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [blocks]
  )
  const unplacedPeople = useMemo(
    () => caregiverUnplacedPeople(blocks, relationships),
    [blocks, relationships]
  )
  const attentionBlockIds = useMemo(() => {
    const ids = new Set<string>()
    for (const block of blocks) {
      if (parentOtherStatusNeedsCheck(block)) ids.add(block.relationshipBlockId)
    }
    return ids
  }, [blocks])

  const whoRaisedYouSummary = useMemo(() => formatWhoRaisedYouSummary(blocks), [blocks])
  const asOf = todayDateString()

  function publish(result: EditorStateResult | null | undefined) {
    if (!result) return
    if (result.relationships) onRelationships?.(result.relationships)
    if (result.blocks) onBlocks?.(result.blocks)
    if (result.blockAnswers) onBlockAnswers?.(result.blockAnswers)
    router.refresh()
  }

  return (
    <div className="space-y-5">
      {/* 4. Unplaced recorded people in this section — yellow rows at the top */}
      {unplacedPeople.length > 0 ? (
        <div className="space-y-2">
          {unplacedPeople.map((person) => {
            const name = person.givenName.trim() || "Unnamed person"
            return (
              <button
                key={person.relationshipRecordId}
                type="button"
                className={cn(
                  "flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium",
                  statusColours.attention.soft
                )}
                onClick={() => setPanel({ type: "place_unplaced", person })}
              >
                <span className="min-w-0 flex-1">
                  {name} · not placed · tap to place
                </span>
                <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
              </button>
            )
          })}
        </div>
      ) : null}

      {/* 1. "Who raised you" neutral line + caregiver arrangement tree entries */}
      <div className="space-y-2">
        <button
          type="button"
          className={cn(
            "flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left",
            statusColours.neutral.soft
          )}
          onClick={() => setPanel({ type: "who_raised_you" })}
        >
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-[11px] font-medium uppercase tracking-wide opacity-80">
              Who raised you
            </span>
            {whoRaisedYouSummary ? (
              <span className="block text-sm font-medium">{whoRaisedYouSummary}</span>
            ) : (
              <span className="block text-sm italic text-muted-foreground">Not recorded</span>
            )}
          </span>
          <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
        </button>

        {arrangements.length > 0 ? (
          <ul>
            {arrangements.map((block, index) => {
              const title =
                arrangementTypeLabel(block.arrangementType, block.arrangementDetail) ||
                "Caregiver arrangement"
              const meta = yearSpan(block.startedOn, block.endedOn)
              const members = relationships
                .filter((person) => person.relationshipBlockId === block.relationshipBlockId)
                .sort((a, b) => a.displayOrder - b.displayOrder)
              return (
                <TreeBranch
                  key={block.relationshipBlockId}
                  intoLayer={2}
                  isLast={index === arrangements.length - 1}
                >
                  <TreeLineRow
                    layer={2}
                    selected={false}
                    onOpen={() => setPanel({ type: "arrangement_edit", block })}
                    addChoices={addChoicesForBlockKind("caregiver_arrangement")}
                    addAriaLabel={`Add to ${title}`}
                    onAdd={(choiceId) =>
                      setPanel({
                        type: "arrangement_add_person",
                        block,
                        role: choiceId === "sibling" ? "sibling" : "caregiver",
                      })
                    }
                  >
                    <span className={treeLayer2TitleClassName}>{title}</span>
                    {meta ? <span className={treeLayer2MetaClassName}>{meta}</span> : null}
                  </TreeLineRow>
                  {members.length > 0 ? (
                    <ul>
                      {members.map((person, memberIndex) => {
                        const name = person.givenName.trim() || "Unnamed"
                        const age = person.dateOfBirth.trim()
                          ? personAge(person.dateOfBirth, asOf)
                          : null
                        const roleText =
                          person.blockRole === "sibling" ? "sibling" : "caregiver"
                        const metaLine = [roleText, age != null ? String(age) : ""]
                          .filter(Boolean)
                          .join(" · ")
                        return (
                          <TreeBranch
                            key={person.relationshipRecordId}
                            intoLayer={3}
                            isLast={memberIndex === members.length - 1}
                          >
                            <TreeLineRow
                              layer={3}
                              selected={false}
                              onOpen={() =>
                                setPanel({
                                  type: "arrangement_edit_person",
                                  person,
                                  block,
                                })
                              }
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={cn(
                                    treeLayer3AvatarClassName,
                                    person.deceased
                                      ? "border-2 border-dashed border-[#a1a1aa]"
                                      : "bg-muted"
                                  )}
                                  aria-hidden
                                >
                                  {name.slice(0, 1).toUpperCase() || "?"}
                                </span>
                                <span className={cn(treeLayer3TitleClassName, "min-w-0")}>
                                  {name}
                                </span>
                              </span>
                              <span className={cn(treeLayer3MetaClassName, "w-full")}>
                                {metaLine}
                              </span>
                            </TreeLineRow>
                          </TreeBranch>
                        )
                      })}
                    </ul>
                  ) : null}
                </TreeBranch>
              )
            })}
          </ul>
        ) : null}
      </div>

      {/* 2 & 3. Biological parents + Mother's & Father's other relationships on shared RelationshipTreeSection */}
      <RelationshipTreeSection
        clientId={clientId}
        clientName={clientName}
        relationships={relationships}
        blocks={blocks}
        blockAnswers={blockAnswers}
        relationshipStatus={relationshipStatus}
        dateOfBirth={dateOfBirth}
        events={events}
        cards="parents"
        hideParentsCardChrome
        caregiversV2
        attentionBlockIds={attentionBlockIds}
        attentionHint="Tap to change"
        onBlockClick={(blockId) => {
          if (bioBlock && blockId === bioBlock.relationshipBlockId) {
            setPanel({ type: "bio_status", block: bioBlock })
            return true
          }
          return false
        }}
        onRelationships={onRelationships}
        onBlocks={onBlocks}
        onBlockAnswers={onBlockAnswers}
      />

      {/* Panels */}
      {panel?.type === "who_raised_you" ? (
        <WhoRaisedYouPanel
          clientId={clientId}
          dateOfBirth={dateOfBirth}
          initialValue={whoRaisedYouFromBlocks(blocks)}
          onSaved={(result) => {
            publish(result)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}

      {panel?.type === "bio_status" ? (
        <BiologicalParentsStatusPanel
          clientId={clientId}
          block={panel.block}
          onSaved={(result) => {
            publish(result)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}

      {panel?.type === "arrangement_edit" ? (
        <ArrangementEditPanel
          clientId={clientId}
          block={panel.block}
          onSaved={(result) => {
            publish(result)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}

      {panel?.type === "arrangement_add_person" && typeof document !== "undefined"
        ? createPortal(
            <RelationshipPanelShell
              ariaLabel={panel.role === "sibling" ? "New sibling" : "New caregiver"}
              title={panel.role === "sibling" ? "New sibling" : "New caregiver"}
              onDismiss={() => setPanel(null)}
            >
              <AddArrangementPersonBody
                clientId={clientId}
                block={panel.block}
                role={panel.role}
                people={relationships}
                onSaved={(result) => {
                  publish(result)
                  setPanel(null)
                }}
                onCancel={() => setPanel(null)}
              />
            </RelationshipPanelShell>,
            document.body
          )
        : null}

      {panel?.type === "arrangement_edit_person" ? (
        <CaregiverPersonEditPanel
          clientId={clientId}
          person={panel.person}
          block={panel.block}
          blocks={blocks}
          people={relationships}
          requirePlacement={false}
          onSaved={(result) => {
            publish(result)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}

      {panel?.type === "place_unplaced" ? (
        <CaregiverPersonEditPanel
          clientId={clientId}
          person={panel.person}
          block={null}
          blocks={blocks}
          people={relationships}
          requirePlacement
          onSaved={(result) => {
            publish(result)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}
    </div>
  )
}

function WhoRaisedYouPanel({
  clientId,
  dateOfBirth,
  initialValue,
  onSaved,
  onClose,
}: {
  clientId: string
  dateOfBirth: string | null
  initialValue: WhoRaisedYouValue
  onSaved: (result: EditorStateResult) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<WhoRaisedYouValue>(initialValue)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = isSectionFormDirty(initialValue, draft)

  function isSelected(id: "biological_parents" | ArrangementType): boolean {
    if (id === "biological_parents") return draft.biologicalParents
    return draft.arrangements.some((item) => item.arrangementType === id)
  }

  function toggleChoice(id: "biological_parents" | ArrangementType) {
    if (id === "biological_parents") {
      setDraft((current) => ({ ...current, biologicalParents: !current.biologicalParents }))
      return
    }
    setDraft((current) => {
      const exists = current.arrangements.some((item) => item.arrangementType === id)
      if (exists) {
        return {
          ...current,
          arrangements: current.arrangements.filter((item) => item.arrangementType !== id),
        }
      }
      const nextItem: WhoRaisedYouArrangementDraft = {
        arrangementType: id,
        blockId: null,
        startedOn: "",
        endedOn: "",
        arrangementDetail: "",
      }
      return { ...current, arrangements: [...current.arrangements, nextItem] }
    })
  }

  function updateArrangement(
    type: ArrangementType,
    patch: Partial<WhoRaisedYouArrangementDraft>
  ) {
    setDraft((current) => ({
      ...current,
      arrangements: current.arrangements.map((item) =>
        item.arrangementType === type ? { ...item, ...patch } : item
      ),
    }))
  }

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    for (const arrangement of draft.arrangements) {
      if (!isFlexibleRangeValid(arrangement.startedOn, arrangement.endedOn)) {
        setSaving(false)
        setError("The end can't be before the start.")
        return
      }
    }
    const result = await saveWhoRaisedYouAction(clientId, draft)
    setSaving(false)
    if (!result || ("error" in result && result.error)) {
      setError((result && "error" in result && result.error) || "Could not save.")
      return
    }
    onSaved(result as EditorStateResult)
  }

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      variant="section-form"
      title="Who raised you"
      dirty={dirty}
      saving={saving}
      onSave={() => void handleSave()}
      onDismiss={onClose}
    >
      <div className="space-y-3 pb-4">
        <p className="text-sm text-muted-foreground">
          Choose everyone who raised the client. You can pick more than one.
        </p>
        {WHO_RAISED_YOU_OPTIONS.map((option) => {
          const checked = isSelected(option.id)
          const arrangement =
            option.id !== "biological_parents"
              ? draft.arrangements.find((item) => item.arrangementType === option.id)
              : undefined
          const checkboxId = `who_raised_${option.id}`
          return (
            <div key={option.id} className="space-y-2">
              <label
                htmlFor={checkboxId}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm",
                  checked ? "border-primary bg-primary/5 font-medium" : "border-input"
                )}
              >
                <Checkbox
                  id={checkboxId}
                  checked={checked}
                  onCheckedChange={() => toggleChoice(option.id)}
                />
                <span className="min-w-0 flex-1">{option.panelLabel}</span>
              </label>

              {checked && arrangement ? (
                <div className="space-y-3 border-l-2 border-muted pl-4">
                  {option.id === "other" ? (
                    <TextField
                      id="who_raised_other_detail"
                      label="Describe"
                      value={arrangement.arrangementDetail}
                      onChange={(arrangementDetail) =>
                        updateArrangement("other", { arrangementDetail })
                      }
                    />
                  ) : null}
                  <FlexibleRangeField
                    id={`who_raised_${option.id}`}
                    start={arrangement.startedOn}
                    end={arrangement.endedOn}
                    mode="client-at-event"
                    clientDateOfBirth={dateOfBirth}
                    onStartChange={(startedOn) =>
                      updateArrangement(arrangement.arrangementType, { startedOn })
                    }
                    onEndChange={(endedOn) =>
                      updateArrangement(arrangement.arrangementType, { endedOn })
                    }
                  />
                </div>
              ) : null}
            </div>
          )
        })}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </SidePanel>,
    document.body
  )
}

function BiologicalParentsStatusPanel({
  clientId,
  block,
  onSaved,
  onClose,
}: {
  clientId: string
  block: RelationshipBlock
  onSaved: (result: EditorStateResult) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState({
    status: block.status,
    statusDetail: block.statusDetail,
    startedOn: block.startedOn,
    endedOn: block.endedOn,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = isSectionFormDirty(
    {
      status: block.status,
      statusDetail: block.statusDetail,
      startedOn: block.startedOn,
      endedOn: block.endedOn,
    },
    draft
  )

  async function handleSave() {
    if (saving) return
    if (draft.status === "other" && !draft.statusDetail.trim()) {
      setError("Describe the parents' relationship.")
      return
    }
    setSaving(true)
    setError(null)
    const result = await updateRelationshipBlockAction(clientId, {
      ...block,
      status: draft.status,
      statusDetail: draft.status === "other" ? draft.statusDetail.trim() : "",
      startedOn: draft.startedOn,
      endedOn: draft.endedOn,
    })
    setSaving(false)
    if (!result || ("error" in result && result.error)) {
      setError((result && "error" in result && result.error) || "Could not save.")
      return
    }
    onSaved(result as EditorStateResult)
  }

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      variant="section-form"
      title="Biological parents' relationship"
      dirty={dirty}
      saving={saving}
      onSave={() => void handleSave()}
      onDismiss={onClose}
    >
      <div className="space-y-5 pb-4">
        <ul className="space-y-2" role="radiogroup" aria-label="Biological parents' relationship">
          {BIOLOGICAL_PARENTS_STATUS_OPTIONS.map((option) => {
            const selected = draft.status === option.value
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={saving}
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      status: option.value,
                      statusDetail: option.value === "other" ? current.statusDetail : "",
                    }))
                  }
                  className={cn(
                    "flex min-h-12 w-full items-center rounded-md px-3 py-2 text-left text-sm",
                    selected
                      ? "bg-neutral-900 font-medium text-white dark:bg-neutral-100 dark:text-neutral-900"
                      : "border border-input bg-background hover:bg-muted"
                  )}
                >
                  {option.label}
                </button>
              </li>
            )
          })}
        </ul>

        {draft.status === "other" ? (
          <TextField
            id="bio_parents_status_other"
            label="Describe"
            value={draft.statusDetail}
            onChange={(statusDetail) => setDraft((current) => ({ ...current, statusDetail }))}
          />
        ) : null}

        <FlexibleDateField
          id="bio_parents_started"
          dateLabel="Started (optional)"
          mode="date-only"
          value={draft.startedOn}
          onChange={(startedOn) => setDraft((current) => ({ ...current, startedOn }))}
        />

        <FlexibleDateField
          id="bio_parents_ended"
          dateLabel="Ended (optional)"
          mode="date-only"
          value={draft.endedOn}
          onChange={(endedOn) => setDraft((current) => ({ ...current, endedOn }))}
        />

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </SidePanel>,
    document.body
  )
}

function ArrangementEditPanel({
  clientId,
  block,
  onSaved,
  onClose,
}: {
  clientId: string
  block: RelationshipBlock
  onSaved: (result: EditorStateResult) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<RelationshipBlock>(block)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const dirty = isSectionFormDirty(block, draft)

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    const result = await updateRelationshipBlockAction(clientId, draft)
    setSaving(false)
    if (!result || ("error" in result && result.error)) {
      setError((result && "error" in result && result.error) || "Could not save.")
      return
    }
    onSaved(result as EditorStateResult)
  }

  async function handleRemove() {
    setSaving(true)
    setError(null)
    const result = await deleteRelationshipBlockAction(clientId, block.relationshipBlockId)
    setSaving(false)
    if (!result || ("error" in result && result.error)) {
      setError((result && "error" in result && result.error) || "Could not remove.")
      return
    }
    setConfirmRemove(false)
    onSaved(result as EditorStateResult)
  }

  if (typeof document === "undefined") return null

  const title =
    arrangementTypeLabel(block.arrangementType, block.arrangementDetail) || "Caregiver arrangement"

  return (
    <>
      {createPortal(
        <SidePanel
          variant="section-form"
          title={title}
          dirty={dirty}
          saving={saving}
          onSave={() => void handleSave()}
          onDismiss={onClose}
        >
          <div className="space-y-5 pb-4">
            <BlockFields block={draft} locked={false} onChange={setDraft} />
            <div className="border-t pt-4">
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                disabled={saving}
                onClick={() => setConfirmRemove(true)}
              >
                Remove arrangement
              </Button>
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </SidePanel>,
        document.body
      )}
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${title}?`}
        description="People in this arrangement will become unplaced so you can place them elsewhere."
        confirmLabel="Remove"
        onConfirm={() => handleRemove()}
      />
    </>
  )
}

function AddArrangementPersonBody({
  clientId,
  block,
  role,
  people,
  onSaved,
  onCancel,
}: {
  clientId: string
  block: RelationshipBlock
  role: "caregiver" | "sibling"
  people: RelationshipRecord[]
  onSaved: (result: EditorStateResult) => void
  onCancel: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(draft: PersonDraft) {
    setSaving(true)
    setError(null)
    const result = await saveRelationshipPersonDraftAction(clientId, {
      relationshipBlockId: block.relationshipBlockId,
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
    setSaving(false)
    if (!result || ("error" in result && result.error)) {
      setError((result && "error" in result && result.error) || "Could not save.")
      return
    }
    onSaved(result as EditorStateResult)
  }

  return (
    <NewPersonDraftForm
      block={block}
      people={people}
      role={role}
      error={error}
      saving={saving}
      onSave={(draft) => void save(draft)}
      onCancel={onCancel}
    />
  )
}

function CaregiverPersonEditPanel({
  clientId,
  person,
  block,
  blocks,
  people,
  requirePlacement,
  onSaved,
  onClose,
}: {
  clientId: string
  person: RelationshipRecord
  block: RelationshipBlock | null
  blocks: RelationshipBlock[]
  people: RelationshipRecord[]
  requirePlacement: boolean
  onSaved: (result: EditorStateResult) => void
  onClose: () => void
}) {
  const initialDraft = useMemo(() => draftFromPerson(person), [person])
  const [draft, setDraft] = useState<PersonDraft>(initialDraft)
  const placementOptions = useMemo(
    () => caregiverPlacementOptions(blocks, people),
    [blocks, people]
  )
  const [placementId, setPlacementId] = useState<string>(
    requirePlacement ? placementOptions[0]?.id ?? "" : ""
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = isSectionFormDirty(initialDraft, draft) || Boolean(requirePlacement && placementId)

  async function handleSave() {
    if (saving) return
    if (requirePlacement && !placementId) {
      setError("Choose a relationship.")
      return
    }
    setSaving(true)
    setError(null)
    let latest: EditorStateResult | null = null

    if (requirePlacement) {
      const chosen = placementOptions.find((option) => option.id === placementId)
      if (!chosen) {
        setSaving(false)
        setError("Choose a relationship.")
        return
      }
      const moved = await moveBlockMemberAction(
        clientId,
        person.relationshipRecordId,
        chosen.blockId,
        chosen.defaultRole as BlockRole,
        draft.blockRoleType
      )
      if (!moved || ("error" in moved && moved.error)) {
        setSaving(false)
        setError((moved && "error" in moved && moved.error) || "Could not place this person.")
        return
      }
      latest = moved as EditorStateResult
    }

    const updated = await updateBlockMemberAction(clientId, personFromDraft(person, draft))
    setSaving(false)
    if (!updated || ("error" in updated && updated.error)) {
      setError((updated && "error" in updated && updated.error) || "Could not save.")
      return
    }
    onSaved((updated as EditorStateResult) ?? latest ?? {})
  }

  if (typeof document === "undefined") return null

  const title = person.givenName.trim() || (requirePlacement ? "Place person" : "Edit person")

  return createPortal(
    <SidePanel
      variant="section-form"
      title={title}
      dirty={dirty}
      saving={saving}
      onSave={() => void handleSave()}
      onDismiss={onClose}
    >
      <div className="space-y-5 pb-4">
        {requirePlacement ? (
          <SelectField
            id="caregiver_place_relationship"
            label="Relationship"
            value={placementId}
            onChange={setPlacementId}
          >
            <option value="">Choose a relationship…</option>
            {placementOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </SelectField>
        ) : null}

        <PersonFields
          idPrefix={`caregiver-person-${person.relationshipRecordId}`}
          person={person}
          block={block}
          draft={draft}
          onChange={setDraft}
        />

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </SidePanel>,
    document.body
  )
}
