"use client"

import { UserMessage } from "@/lib/ui/user-message"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useActionState, useEffect } from "react"

import {
  deleteEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { DeleteConfirmationButton } from "@/components/delete-confirmation-button"
import { TextField } from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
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
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href={`/clients/${clientId}`}>Cancel</Link>
          </Button>
        </div>
      </form>

      <DeleteConfirmationButton
        entityName="emergency contact"
        onDelete={async () => {
          const result = await deleteEmergencyContact(
            clientId,
            contact.contactId
          )
          if (result.error) throw new UserMessage(result.error)
          router.push(`/clients/${clientId}`)
        }}
      />
    </>
  )
}

