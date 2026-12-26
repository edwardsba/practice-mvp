"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect } from "react"

import { ActionError } from "@/components/shared/messages"
import {
  deleteEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"

export function EmergencyContactEditForm({
  clientId,
  contact,
}: {
  clientId: string
  contact: EmergencyContactRow
}) {
  const router = useRouter()
  const action = updateEmergencyContact.bind(null, clientId, contact.contactId)
  const [state, formAction, pending] = useActionState(
    action,
    {} as EmergencyContactFormState
  )

  useEffect(() => {
    if (state.success) {
      router.push(`/clients/${clientId}`)
    }
  }, [state.success, clientId, router])

  return (
    <>
      <form action={formAction} className="space-y-4">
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

        {state.error ? (
          <ActionError>{state.error}</ActionError>
        ) : null}

        <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" href={`/clients/${clientId}`}>Cancel</Button>
          </>
        }
      />
      </form>

      <EntityDeleteSection
        kind="emergency_contact"
        id={contact.contactId}
        deleteAction={async () => {
          const result = await deleteEmergencyContact(
            clientId,
            contact.contactId
          )
          if (result.error) return { error: result.error }
          router.push(`/clients/${clientId}`)
        }}
      />
    </>
  )
}

