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
import { ChooseProfessionalPanel } from "@/components/medical-contacts/choose-professional-panel"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { FormCheckboxField } from "@/components/treatment-plan/form-fields"
import { AddButton, Button, ButtonRow } from "@/components/shared/buttons"
import { SidePanel } from "@/components/shared/side-panel"
import { LockedField, TextField } from "@/components/shared/fields"
import { SAVING } from "@/lib/ui/message-words"
import {
  professionalOptionLabel,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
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
  professionals,
  medication = null,
}: {
  clientId: string
  contacts: MedicalContactListItem[]
  professionals: ProfessionalOption[]
  medication?: MedicationSupervisionRecord | null
}) {
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<MedicalContactListItem | null>(null)

  const availableToAdd = professionals.filter(
    (professional) =>
      !contacts.some((contact) => contact.professionalId === professional.professionalId)
  )
  const addDisabled = availableToAdd.length === 0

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

      {addDisabled ? (
        <span className="inline-block px-1 text-sm text-muted-foreground">
          + Add medical contact
        </span>
      ) : (
        <AddButton onClick={() => setAddOpen(true)}>+ Add medical contact</AddButton>
      )}
      {addDisabled && professionals.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Every professional is already on this list.
        </p>
      ) : null}

      <MedicalContactPanel
        open={addOpen}
        onOpenChange={setAddOpen}
        clientId={clientId}
        professionals={availableToAdd}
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
        professionals={professionals}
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
  professionals: ProfessionalOption[]
  contact: MedicalContactListItem | null
  onDone: () => void
}) {
  if (!props.open || typeof document === "undefined") return null
  return <MedicalContactPanelOpen {...props} />
}

function MedicalContactPanelOpen({
  onOpenChange,
  clientId,
  professionals,
  contact,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  professionals: ProfessionalOption[]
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
  const [chooseOpen, setChooseOpen] = useState(false)

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
      onDone()
    }
  }, [state.success, onOpenChange, onDone])

  const chosen = professionals.find((row) => row.professionalId === professionalId)
    ?? (contact ? contact.professional : null)
  const dirty =
    professionalId !== (contact?.professionalId ?? "") ||
    notes !== (contact?.notes ?? "") ||
    isMain !== (contact?.isMain ?? false)

  return createPortal(
    <>
      <SidePanel
        title={contact ? "Edit medical contact" : "Add medical contact"}
        dirty={dirty}
        saving={pending}
        error={state.error}
        onDismiss={() => onOpenChange(false)}
      >
        <SaveForm id={formId} action={formAction} className="space-y-4">
          <input type="hidden" name="professional_id" value={professionalId} />
          {contact ? (
            <p className="text-sm font-medium">
              {formatMedicalContactLabel(contact.professional)}
            </p>
          ) : (
            <LockedField
              id="medical_professional"
              label="Professional"
              value={chosen ? professionalOptionLabel(chosen) : "None chosen"}
              action={
                <Button kind="secondary" type="button" onClick={() => setChooseOpen(true)}>
                  {professionalId ? "Change professional" : "Choose professional"}
                </Button>
              }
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
      </SidePanel>
      <ChooseProfessionalPanel
        open={chooseOpen}
        title="Choose professional"
        professionals={professionals}
        onChosen={async (id) => {
          setProfessionalId(id)
          setChooseOpen(false)
          return true
        }}
        onClose={() => setChooseOpen(false)}
      />
    </>,
    document.body
  )
}
