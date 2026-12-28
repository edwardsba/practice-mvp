"use client"

import { useEffect, useMemo, useState } from "react"

import { SingleChoiceField } from "@/components/shared/fields"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import {
  PersonFields,
  emptyPersonDraft,
  type PersonDraft,
} from "@/components/client-background/relationship-panel-shared"
import { RelationshipEditFooter } from "@/components/client-background/relationship-edit-footer"
import { Button } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  addingToContextLine,
  childTypeOptionLabel,
  firstPartnerGivenName,
} from "@/lib/client-background/add-to-relationship"
import type { PlacementOption } from "@/lib/client-background/interview-section-5"
import { personDraftHasRequiredContent } from "@/lib/client-background/person-draft"
import { choose, nameOrTypeRequired } from "@/lib/ui/message-words"
import { siblingTypesForBlock } from "@/lib/client-background/relationship-blocks"
import {
  type BlockRole,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { SaveForm } from "@/components/shared/save-form"

/** @deprecated Use PersonDraft — kept as an alias for call sites mid-migration. */
export type NewPersonDraftFields = PersonDraft

/**
 * Shared browser-only new-person draft (Partner / Child / Sibling / unplaced).
 * Uses the same PersonFields form as edit. Nothing is written until Save.
 */
export function NewPersonDraftForm({
  block,
  people,
  role,
  error,
  saving = false,
  contextLine,
  title: titleOverride,
  initialDraft,
  placementOptions,
  placementValue = "",
  onPlacementChange,
  onDelete,
  deleteLabel = "Delete",
  hideContextStrip,
  name: confirmName,
  onSave,
  onCancel,
  onDirtyChange,
}: {
  /** Null for History unplaced-person drafts. */
  block: RelationshipBlock | null
  people: RelationshipRecord[]
  role: BlockRole | "unplaced"
  error: string | null
  saving?: boolean
  /** Override the default "Adding to: …" context strip. */
  contextLine?: string
  title?: string
  /** Prefill fields (e.g. self-report person). */
  initialDraft?: Partial<PersonDraft>
  /** Interview place-person: Relationship field at the top. */
  placementOptions?: PlacementOption[]
  placementValue?: string
  onPlacementChange?: (value: string) => void
  /** When set, shows Delete under "Not needed, or a duplicate?". */
  onDelete?: () => void
  deleteLabel?: string
  /** Hide the grey context strip (default when placementOptions are provided). */
  hideContextStrip?: boolean
  /** When set with onDelete, form owns ConfirmDialog titled `Delete ${name} from this list?`. */
  name?: string
  onSave: (draft: PersonDraft) => void | Promise<void>
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const siblingDefault =
    role === "sibling" && block ? siblingTypesForBlock(block.kind)[0] ?? "" : ""
  const seed: PersonDraft = {
    ...emptyPersonDraft,
    ...initialDraft,
    blockRoleType: initialDraft?.blockRoleType ?? siblingDefault,
  }
  const [draft, setDraft] = useState<PersonDraft>(() => seed)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [refuseError, setRefuseError] = useState<string | null>(null)
  const dismiss = useSidePanelDismiss()
  const partnerName = block ? firstPartnerGivenName(people, block.relationshipBlockId) : ""
  const dirty = JSON.stringify(draft) !== JSON.stringify(seed)
  const canSave = personDraftHasRequiredContent(draft)
  const showContext = !(hideContextStrip ?? Boolean(placementOptions?.length))
  void titleOverride

  const syntheticPerson = useMemo((): RelationshipRecord => {
    return {
      relationshipRecordId: "draft-person",
      relationshipBlockId: block?.relationshipBlockId ?? null,
      relationshipToClient: "other_caregiver",
      givenName: draft.givenName,
      sex: draft.sex,
      dateOfBirth: draft.dateOfBirth,
      dateOfDeath: draft.dateOfDeath,
      deceased: draft.deceased,
      ageAtDeath: null,
      healthOrCauseOfDeath: "",
      childTypeDetail: "",
      notKnown: draft.notKnown,
      healthStatus: draft.healthStatus,
      supportive: draft.supportive,
      conflict: draft.conflict,
      qualityOfRelationship: draft.qualityOfRelationship,
      dependency: draft.dependency,
      livingSituation: draft.livingSituation as RelationshipRecord["livingSituation"],
      blockRole: role === "unplaced" ? "" : role,
      blockRoleType: draft.blockRoleType,
      caregiverRelationship: "",
      caregiverRelationshipDetail: "",
      displayOrder: 0,
      placementReview: role === "unplaced" ? "unplaced" : "",
    }
  }, [block?.relationshipBlockId, draft, role])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  function requestClose() {
    if (dismiss) {
      dismiss()
      return
    }
    onCancel()
  }

  function requestDelete() {
    if (!onDelete) return
    if (confirmName) {
      setConfirmDelete(true)
      return
    }
    onDelete()
  }

  const resolvedContext =
    contextLine ??
    (block ? addingToContextLine(block, people) : "Adding an unplaced person (History Who)")

  const placementChoices =
    placementOptions?.map((option) => ({
      value: option.id,
      label: option.label,
      disabled: option.disabled,
      note: option.note,
    })) ?? []

  const selectedPlacement = placementOptions?.find((option) => option.id === placementValue)

  return (
    <SaveForm
      className="space-y-4"
      onSubmit={() => {
        if (!canSave) {
          setRefuseError(nameOrTypeRequired())
          return false
        }
        if (Boolean(placementOptions?.length) && !placementValue) {
          setRefuseError(choose("a relationship"))
          return false
        }
        setRefuseError(null)
        void onSave(draft)
      }}
    >
      <div className="space-y-4">
        {showContext ? (
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">{resolvedContext}</p>
        ) : null}
        {placementOptions && placementOptions.length > 0 ? (
          <div className="space-y-2">
              <SingleChoiceField
                id="person-placement"
                label="Relationship"
                value={placementValue}
                grows
                onChange={(value) => {
                  const option = placementOptions.find((item) => item.id === value)
                  if (option?.disabled) return
                  onPlacementChange?.(value)
                }}
                options={placementChoices.map((option) => ({
                  value: option.value,
                  label: option.label,
                  disabled: placementOptions.find((item) => item.id === option.value)?.disabled,
                }))}
              />
            {selectedPlacement?.note ? (
              <p className="text-sm text-muted-foreground">{selectedPlacement.note}</p>
            ) : null}
            {placementOptions.some((option) => option.disabled && option.note) &&
            !selectedPlacement?.note ? (
              <ul className="space-y-1 text-sm text-muted-foreground">
                {placementOptions
                  .filter((option) => option.disabled && option.note)
                  .map((option) => (
                    <li key={option.id}>{option.note}</li>
                  ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <PersonFields
          idPrefix={`new-person-${block?.relationshipBlockId ?? "unplaced"}`}
          person={syntheticPerson}
          block={block}
          draft={draft}
          onChange={setDraft}
          childTypeLabel={
            role === "child" ? (type) => childTypeOptionLabel(type, partnerName) : undefined
          }
        />
        {onDelete ? (
          <div className="space-y-2 border-t pt-4">
            <p className="text-sm text-muted-foreground">Not needed, or a duplicate?</p>
            <Button
              kind="delete"
              type="button"
              disabled={saving}
              onClick={requestDelete}
            >
              {deleteLabel}
            </Button>
          </div>
        ) : null}
      </div>
      <RelationshipEditFooter
        saving={saving}
        error={refuseError ?? error}
        onCancel={requestClose}
        onSave={() => {
          if (!canSave) {
            setRefuseError(nameOrTypeRequired())
            return
          }
          if (Boolean(placementOptions?.length) && !placementValue) {
            setRefuseError(choose("a relationship"))
            return
          }
          setRefuseError(null)
          void onSave(draft)
        }}
      />
      {confirmName && onDelete ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete ${confirmName} from this list?`}
          description="They stay on the self-report, but won't be listed as unplaced here."
          confirmLabel="Delete"
          onConfirm={() => {
            setConfirmDelete(false)
            onDelete()
          }}
        />
      ) : null}
    </SaveForm>
  )
}
