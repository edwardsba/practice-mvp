"use client"

import { SAVING } from "@/lib/ui/message-words"

import { useActionState, useEffect } from "react"
import { usePageMove } from "@/components/shared/leaving"

import {
  deleteEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import { SaveForm } from "@/components/shared/save-form"

export function EmergencyContactEditForm({
  clientId,
  contact,
}: {
  clientId: string
  contact: EmergencyContactRow
}) {
  const move = usePageMove()
  const action = updateEmergencyContact.bind(null, clientId, contact.contactId)
  const [state, formAction, pending] = useActionState(
    action,
    {} as EmergencyContactFormState
  )

  useEffect(() => {
    if (state.success) {
      move.saved(`/clients/${clientId}`)
    }
  }, [state.success, clientId, move])

  return (
    <>
      <SaveForm action={formAction} className="space-y-4">
        <TextField
          id="role"
          name="role"
          label="Role"
          defaultValue={contact.role ?? ""}
          placeholder="e.g. Partner"
        />
        <TextField
          id="name"
          name="name"
          label="Name"
          required
          defaultValue={contact.name}
        />
        <TextField
          id="phone"
          name="phone"
          label="Phone"
          defaultValue={contact.phone ?? ""}
        />
        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          defaultValue={contact.email ?? ""}
        />

        

        <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
          Save
          </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" href={`/clients/${clientId}`}>Cancel</Button>
          </>
        }
      />
      </SaveForm>

      <EntityDeleteSection
        kind="emergency_contact"
        id={contact.contactId}
        deleteAction={async () => {
          const result = await deleteEmergencyContact(
            clientId,
            contact.contactId
          )
          if (result.error) return { error: result.error }
          move.saved(`/clients/${clientId}`)
        }}
      />
    </>
  )
}

