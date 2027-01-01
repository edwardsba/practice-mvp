"use client"

import { useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

import { usePageMove } from "@/components/shared/leaving"
import { couldNot } from "@/lib/ui/message-words"
import {
  saveEducationAction,
  saveIdentityAction,
  saveLivingSituationAction,
  saveOccupationAction,
  updateBlockMemberAction,
} from "@/app/clients/[client_id]/background/actions"
import {
  DisabilityFieldsEditor,
  EducationFieldsEditor,
  GenderSexualityFieldsEditor,
  LivingFieldsEditor,
  OccupationFieldsEditor,
} from "@/components/client-background/demographics-section"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type {
  EducationFields,
  IdentityFields,
  LivingSituationFields,
  OccupationFields,
  RelationshipRecord,
} from "@/lib/client-background/types"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"

/** Shared section-form wrapper in SidePanel (FM-12, FM-13). */
function SectionValuePanel<T>({
  title,
  saved,
  save,
  onSaved,
  onClose,
  children,
}: {
  title: string
  saved: T
  save: (value: T) => Promise<{ error?: string; value?: T }>
  onSaved?: (value: T) => void
  onClose: () => void
  children: (value: T, onChange: (next: T) => void) => ReactNode
}) {
  const move = usePageMove()
  const [draft, setDraft] = useState<T>(saved)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = isSectionFormDirty(saved, draft)

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    const result = await save(draft)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    onSaved?.(result.value ?? draft)
    onClose()
    move.refresh()
  }

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      title={title}
      dirty={dirty}
      saving={saving}
      error={error}
      onDismiss={onClose}
      footer={
        <SidePanelFooter
          saving={saving}
          error={error}
          onSave={() => void handleSave()}
        />
      }
    >
      <div className="space-y-4 pb-4">
        {children(draft, setDraft)}
      </div>
    </SidePanel>,
    document.body
  )
}

export function GenderSexualityPanel({
  clientId,
  identity,
  client,
  onSaved,
  onClose,
}: {
  clientId: string
  identity: IdentityFields
  client?: ClientBackgroundSuggestions["identity"]
  onSaved?: (identity: IdentityFields) => void
  onClose: () => void
}) {
  return (
    <SectionValuePanel
      title="Gender and sexuality"
      saved={identity}
      save={async (value) => {
        const result = await saveIdentityAction(clientId, value)
        if ("error" in result && result.error) return { error: result.error }
        if (!("identity" in result) || !result.identity) return { error: couldNot("save") }
        return { value: result.identity }
      }}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(value, onChange) => (
        <GenderSexualityFieldsEditor value={value} onChange={onChange} client={client} />
      )}
    </SectionValuePanel>
  )
}

export function DisabilityPanel({
  clientId,
  identity,
  client,
  onSaved,
  onClose,
}: {
  clientId: string
  identity: IdentityFields
  client?: ClientBackgroundSuggestions["identity"]
  onSaved?: (identity: IdentityFields) => void
  onClose: () => void
}) {
  return (
    <SectionValuePanel
      title="Disability"
      saved={identity}
      save={async (value) => {
        const result = await saveIdentityAction(clientId, value)
        if ("error" in result && result.error) return { error: result.error }
        if (!("identity" in result) || !result.identity) return { error: couldNot("save") }
        return { value: result.identity }
      }}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(value, onChange) => (
        <DisabilityFieldsEditor value={value} onChange={onChange} client={client} />
      )}
    </SectionValuePanel>
  )
}

export function EducationPanel({
  clientId,
  education,
  client,
  onSaved,
  onClose,
}: {
  clientId: string
  education: EducationFields
  client?: ClientBackgroundSuggestions["education"]
  onSaved?: (education: EducationFields) => void
  onClose: () => void
}) {
  return (
    <SectionValuePanel
      title="Education"
      saved={education}
      save={async (value) => {
        const result = await saveEducationAction(clientId, value)
        if ("error" in result && result.error) return { error: result.error }
        if (!("education" in result) || !result.education) return { error: couldNot("save") }
        return { value: result.education }
      }}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(value, onChange) => (
        <EducationFieldsEditor value={value} onChange={onChange} client={client} />
      )}
    </SectionValuePanel>
  )
}

export function OccupationFinancePanel({
  clientId,
  occupation,
  client,
  onSaved,
  onClose,
}: {
  clientId: string
  occupation: OccupationFields
  client?: ClientBackgroundSuggestions["occupation"]
  onSaved?: (occupation: OccupationFields) => void
  onClose: () => void
}) {
  return (
    <SectionValuePanel
      title="Occupation and finance"
      saved={occupation}
      save={async (value) => {
        const result = await saveOccupationAction(clientId, value)
        if ("error" in result && result.error) return { error: result.error }
        if (!("occupation" in result) || !result.occupation) return { error: couldNot("save") }
        return { value: result.occupation }
      }}
      onSaved={onSaved}
      onClose={onClose}
    >
      {(value, onChange) => (
        <OccupationFieldsEditor value={value} onChange={onChange} client={client} />
      )}
    </SectionValuePanel>
  )
}

function householdFieldsChanged(before: RelationshipRecord, after: RelationshipRecord): boolean {
  return (
    before.livingSituation !== after.livingSituation ||
    before.dependency !== after.dependency
  )
}

export function LivingSituationPanel({
  clientId,
  livingSituation,
  relationships,
  client,
  onSaved,
  onClose,
}: {
  clientId: string
  livingSituation: LivingSituationFields
  relationships: RelationshipRecord[]
  client?: ClientBackgroundSuggestions["living"]
  onSaved?: (updated: {
    livingSituation: LivingSituationFields
    relationships: RelationshipRecord[]
  }) => void
  onClose: () => void
}) {
  const move = usePageMove()
  const [draft, setDraft] = useState(livingSituation)
  const [people, setPeople] = useState(relationships)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changedPeople = people.filter((person) => {
    const before = relationships.find(
      (row) => row.relationshipRecordId === person.relationshipRecordId
    )
    return Boolean(before && householdFieldsChanged(before, person))
  })
  const dirty = isSectionFormDirty(livingSituation, draft) || changedPeople.length > 0

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    let nextPeople = relationships
    for (const person of changedPeople) {
      const res = await updateBlockMemberAction(clientId, person)
      if (!res || ("error" in res && res.error)) {
        setSaving(false)
        setError((res && "error" in res && res.error) || couldNot("save"))
        return
      }
      nextPeople =
        "relationships" in res && res.relationships
          ? res.relationships
          : nextPeople.map((row) =>
              row.relationshipRecordId === person.relationshipRecordId ? person : row
            )
    }
    const result = await saveLivingSituationAction(clientId, draft)
    setSaving(false)
    if ("error" in result && result.error) {
      setError(result.error)
      return
    }
    if (!("livingSituation" in result) || !result.livingSituation) {
      setError(couldNot("save"))
      return
    }
    onSaved?.({ livingSituation: result.livingSituation, relationships: nextPeople })
    onClose()
    move.refresh()
  }

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      title="Living situation"
      dirty={dirty}
      saving={saving}
      error={error}
      onDismiss={onClose}
      footer={
        <SidePanelFooter
          saving={saving}
          error={error}
          onSave={() => void handleSave()}
        />
      }
    >
      <div className="space-y-4 pb-4">
        <LivingFieldsEditor
          value={draft}
          relationships={people}
          client={client}
          onChange={setDraft}
          onPersonChange={(person) =>
            setPeople((current) =>
              current.map((row) =>
                row.relationshipRecordId === person.relationshipRecordId ? person : row
              )
            )
          }
        />
      </div>
    </SidePanel>,
    document.body
  )
}
