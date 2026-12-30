"use client"

import { useActionState, useEffect, useId, useState } from "react"
import { useRouter } from "next/navigation"
import { createPortal } from "react-dom"

import {
  addMedicalContactAction,
  deleteMedicalContactAction,
  updateMedicalContactAction,
  type MedicalContactFormState,
} from "@/app/clients/[client_id]/medical-contacts/actions"
import { TreatingProfessionals } from "@/components/medical-contacts/treating-professionals"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { FormCheckboxField } from "@/components/treatment-plan/form-fields"
import { AddButton, Button, ButtonRow } from "@/components/shared/buttons"
import { SidePanel } from "@/components/shared/side-panel"
import { TextField } from "@/components/shared/fields"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import { SAVING } from "@/lib/ui/message-words"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { formatMedicalContactLabel } from "@/lib/medical-contacts/rules"
import { SaveForm } from "@/components/shared/save-form"

export type MedicalContactListItem = {
  medicalContactId: string
  professionalId: string
  isMain: boolean
  isResolvedMain: boolean
  notes: string | null
  supervisesLine: string
  professional: ProfessionalOption
}

const emptyState: MedicalContactFormState = {}

export function MedicalContactsSection({
  clientId,
  contacts,
  medication = null,
}: {
  clientId: string
  contacts: MedicalContactListItem[]
  medication?: MedicationSupervisionRecord | null
}) {
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<MedicalContactListItem | null>(null)

  return (
    <div className="space-y-3">
      <TreatingProfessionals
        contacts={contacts.map((contact) => ({
          id: contact.medicalContactId,
          professionalId: contact.professionalId,
          name: formatMedicalContactLabel(contact.professional),
          isMain: contact.isMain,
          notes: contact.notes,
        }))}
        medication={medication}
        scope="all"
        facts="notes"
        onOpenContact={(professionalId) => {
          const contact = contacts.find((row) => row.professionalId === professionalId)
          if (contact) setEditing(contact)
        }}
      />

      <AddButton onClick={() => setAddOpen(true)}>+ Add medical contact</AddButton>

      <MedicalContactPanel
        open={addOpen}
        onOpenChange={setAddOpen}
        clientId={clientId}
        listedIds={contacts.map((contact) => contact.professionalId)}
        contact={null}
        onDone={() => router.refresh()}
      />
      <MedicalContactPanel
        key={editing?.medicalContactId ?? "edit"}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
        clientId={clientId}
        contact={editing}
        onDone={() => {
          setEditing(null)
          router.refresh()
        }}
      />
    </div>
  )
}

function MedicalContactPanel(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  listedIds?: readonly string[]
  contact: MedicalContactListItem | null
  onDone: () => void
}) {
  if (!props.open || typeof document === "undefined") return null
  return <MedicalContactPanelOpen {...props} />
}

function MedicalContactPanelOpen({
  onOpenChange,
  clientId,
  listedIds,
  contact,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  listedIds?: readonly string[]
  contact: MedicalContactListItem | null
  onDone: () => void
}) {
  const formId = useId()
  const action = contact
    ? updateMedicalContactAction.bind(null, clientId, contact.medicalContactId)
    : addMedicalContactAction.bind(null, clientId)

  const [state, formAction, pending] = useActionState(action, emptyState)
  const [professionalId, setProfessionalId] = useState(contact?.professionalId ?? "")
  const [notes, setNotes] = useState(contact?.notes ?? "")
  const [isMain, setIsMain] = useState(contact?.isMain ?? false)

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
      onDone()
    }
  }, [state.success, onOpenChange, onDone])

  const dirty =
    professionalId !== (contact?.professionalId ?? "") ||
    notes !== (contact?.notes ?? "") ||
    isMain !== (contact?.isMain ?? false)

  return createPortal(
      <SidePanel
        title={contact ? "Edit medical contact" : "Add medical contact"}
        dirty={dirty}
        saving={pending}
        error={state.error}
        onDismiss={() => onOpenChange(false)}
      >
        <SaveForm id={formId} action={formAction} className="space-y-4">
          {contact ? (
            <>
            <input type="hidden" name="professional_id" value={professionalId} />
            <p className="text-sm font-medium">
              {formatMedicalContactLabel(contact.professional)}
            </p>
            </>
          ) : (
            <RecordPicker
              id="medical_professional"
              type="professional"
              label="Professional"
              name="professional_id"
              required
              value={professionalId}
              onChange={setProfessionalId}
              excludeIds={listedIds}
            />
          )}

          <TextField
            id="notes"
            name="notes"
            label="Note (optional)"
            value={notes}
            onChange={setNotes}
          />

          <FormCheckboxField
            id="is_main"
            name="is_main"
            label="Main contact"
            defaultChecked={isMain}
            onCheckedChangeExtra={setIsMain}
          />

          {contact ? (
            <EntityDeleteSection
              kind="medical_contact"
              id={contact.medicalContactId}
              deleteAction={async () => {
                const result = await deleteMedicalContactAction(
                  clientId,
                  contact.medicalContactId
                )
                if (result.error) return { error: result.error }
                onOpenChange(false)
                onDone()
              }}
            />
          ) : null}
          <ButtonRow
            pending={pending}
            error={state.error}
            main={
              <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
                Save
              </Button>
            }
            secondary={
              <Button kind="secondary" type="button" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
            }
          />
        </SaveForm>
      </SidePanel>,
    document.body
  )
}
