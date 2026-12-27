"use client"

import { useEffect, useState } from "react"

import { ContextStrip } from "@/components/client-background/context-strip"
import { SingleChoiceField, TextField } from "@/components/client-background/fields"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { FlexibleDateField } from "@/components/shared/date-fields"
import { RelationshipEditFooter } from "@/components/client-background/relationship-edit-footer"
import {
  BlockFields,
  PanelGroup,
  emptyPersonDraft,
  type PersonDraft,
} from "@/components/client-background/relationship-panel-shared"
import { resolveFormContext } from "@/lib/client-background/form-context"
import {
  NEW_RELATIONSHIP_ENTRY_POINTS,
  NEW_RELATIONSHIP_FORM_ID,
  newRelationshipFormIdForEntryPoint,
} from "@/lib/client-background/new-relationship-form"
import { personDraftHasRequiredContent } from "@/lib/client-background/person-draft"
import { nameOrTypeRequired } from "@/lib/ui/message-words"
import {
  SEX_OPTIONS,
  type BlockKind,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { SaveForm } from "@/components/shared/save-form"

export {
  NEW_RELATIONSHIP_ENTRY_POINTS,
  NEW_RELATIONSHIP_FORM_ID,
  newRelationshipFormIdForEntryPoint,
}

export type NewRelationshipDraftSave = {
  kind: BlockKind
  parentSide?: "mother" | "father" | ""
  block: Pick<
    RelationshipBlock,
    | "status"
    | "statusDetail"
    | "arrangementType"
    | "arrangementDetail"
    | "startedOn"
    | "endedOn"
    | "childrenAnswer"
    | "siblingsAnswer"
  >
  person: PersonDraft
}

function draftBlock(kind: BlockKind, parentSide?: "mother" | "father" | ""): RelationshipBlock {
  return {
    relationshipBlockId: `draft-${kind}`,
    kind,
    parentRecordId: null,
    parentSide: parentSide === "mother" || parentSide === "father" ? parentSide : "",
    status: "",
    statusDetail: "",
    arrangementType: "",
    arrangementDetail: "",
    raisedClient: false,
    startedOn: "",
    endedOn: "",
    childrenAnswer: "",
    siblingsAnswer: "",
    displayOrder: 0,
  }
}

/**
 * Shared New relationship / New arrangement form — browser-only draft.
 * Nothing is written until Save. Used by interview and Client Background.
 */
export function NewRelationshipPanel({
  kind,
  parentSide = "",
  people,
  locked = false,
  error,
  saving = false,
  onSave,
  onCancel,
  onDirtyChange,
}: {
  kind: BlockKind
  parentSide?: "mother" | "father" | ""
  people: RelationshipRecord[]
  locked?: boolean
  error: string | null
  saving?: boolean
  onSave: (draft: NewRelationshipDraftSave) => void | Promise<void>
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [blockDraft, setBlockDraft] = useState(() => draftBlock(kind, parentSide))
  const [personDraft, setPersonDraft] = useState<PersonDraft>(emptyPersonDraft)
  const [refuseError, setRefuseError] = useState<string | null>(null)
  const dismiss = useSidePanelDismiss()
  const isArrangement = kind === "caregiver_arrangement"
  const context = resolveFormContext(
    {
      clientName: "",
      about: "self",
      block: blockDraft,
      person:
        kind === "parent_other"
          ? people.find(
              (person) =>
                person.relationshipToClient === parentSide ||
                (person.blockRole === "parent" && person.blockRoleType === parentSide)
            ) ?? null
          : null,
    },
    people
  )
  const showChildren = kind === "client_current" || kind === "client_previous"
  const canSave = personDraftHasRequiredContent(personDraft)
  const dirty =
    canSave ||
    Boolean(blockDraft.status.trim()) ||
    Boolean(blockDraft.statusDetail.trim()) ||
    Boolean(blockDraft.arrangementType.trim()) ||
    Boolean(blockDraft.arrangementDetail.trim()) ||
    Boolean(blockDraft.startedOn.trim()) ||
    Boolean(blockDraft.endedOn.trim()) ||
    Boolean(blockDraft.childrenAnswer) ||
    Boolean(blockDraft.siblingsAnswer) ||
    Boolean(personDraft.sex.trim()) ||
    Boolean(personDraft.dateOfBirth.trim()) ||
    Boolean(personDraft.healthStatus)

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

  function patchPerson(partial: Partial<PersonDraft>) {
    setPersonDraft((current) => ({ ...current, ...partial }))
  }

  return (
    <SaveForm
      data-form-id={NEW_RELATIONSHIP_FORM_ID}
      className="space-y-4"
      onSubmit={() => {
        if (!canSave) {
          setRefuseError(nameOrTypeRequired())
          return false
        }
        setRefuseError(null)
        void onSave({
          kind,
          parentSide,
          block: {
            status: blockDraft.status,
            statusDetail: blockDraft.statusDetail,
            arrangementType: blockDraft.arrangementType,
            arrangementDetail: blockDraft.arrangementDetail,
            startedOn: blockDraft.startedOn,
            endedOn: blockDraft.endedOn,
            childrenAnswer: blockDraft.childrenAnswer,
            siblingsAnswer: blockDraft.siblingsAnswer,
          },
          person: personDraft,
        })
      }}
    >
      <div className="space-y-4">
        <ContextStrip lines={context.lines} readOnly />
        <PanelGroup title={isArrangement ? "Arrangement" : "Relationship"} index={0}>
          <BlockFields
            block={blockDraft}
            locked={locked}
            showChildrenQuestion={showChildren}
            onChange={setBlockDraft}
          />
        </PanelGroup>

        <PanelGroup title={isArrangement ? "Caregiver" : "Partner"} index={1}>
          <div className="space-y-3">
            <TextField
              id={`new-rel-${kind}-name`}
              label="Name"
              value={personDraft.givenName}
              onChange={(givenName) => patchPerson({ givenName })}
            />
            <SingleChoiceField
              id={`new-rel-${kind}-sex`}
              label="Sex"
              value={personDraft.sex}
              onChange={(sex) => patchPerson({ sex })}
              options={SEX_OPTIONS.map((option) => ({ value: option, label: option }))}
            />
            <FlexibleDateField
              id={`new-rel-${kind}-dob`}
              dateLabel="Date of birth or age"
              mode="person"
              value={personDraft.dateOfBirth}
              onChange={(dateOfBirth) => patchPerson({ dateOfBirth })}
            />
          </div>
        </PanelGroup>

        {showChildren ? (
          <PanelGroup title="Children" index={2}>
            <p className="text-sm text-muted-foreground">
              Add children after saving, with + on the relationship line.
            </p>
          </PanelGroup>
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
          setRefuseError(null)
          void onSave({
            kind,
            parentSide,
            block: {
              status: blockDraft.status,
              statusDetail: blockDraft.statusDetail,
              arrangementType: blockDraft.arrangementType,
              arrangementDetail: blockDraft.arrangementDetail,
              startedOn: blockDraft.startedOn,
              endedOn: blockDraft.endedOn,
              childrenAnswer: blockDraft.childrenAnswer,
              siblingsAnswer: blockDraft.siblingsAnswer,
            },
            person: personDraft,
          })
        }}
      />
    </SaveForm>
  )
}

/** Both entry points resolve to this same React component. */
export function newRelationshipFormForEntryPoint(
  entry: keyof typeof NEW_RELATIONSHIP_ENTRY_POINTS
): typeof NewRelationshipPanel {
  void entry
  return NewRelationshipPanel
}
