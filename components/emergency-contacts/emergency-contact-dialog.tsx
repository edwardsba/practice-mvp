"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect } from "react"

import { ActionError } from "@/components/shared/messages"
import {
  createEmergencyContact,
  deleteEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"

export function EmergencyContactDialog({
  open,
  onOpenChange,
  clientId,
  contact,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  contact?: EmergencyContactRow | null
}) {
  const router = useRouter()
  const action = contact
    ? updateEmergencyContact.bind(null, clientId, contact.contactId)
    : createEmergencyContact.bind(null, clientId)

  const [state, formAction, pending] = useActionState(
    action,
    {} as EmergencyContactFormState
  )

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
    }
  }, [state.success, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {contact ? "Edit emergency contact" : "Add emergency contact"}
          </DialogTitle>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <TextField
            id="role"
            name="role"
            label="Role"
            defaultValue={contact?.role ?? ""}
            placeholder="e.g. Partner"
          />
          <TextField
            id="name"
            name="name"
            label="Name"
            required
            defaultValue={contact?.name ?? ""}
          />
          <TextField
            id="phone"
            name="phone"
            label="Phone"
            defaultValue={contact?.phone ?? ""}
          />
          <TextField
            id="email"
            name="email"
            label="Email"
            type="email"
            defaultValue={contact?.email ?? ""}
          />

          {state.error ? (
            <ActionError>{state.error}</ActionError>
          ) : null}

          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:justify-between">
            {contact ? (
              <div className="[&>div]:mt-0 [&>div]:border-0 [&>div]:pt-0">
                <EntityDeleteSection
                  kind="emergency_contact"
                  id={contact.contactId}
                  deleteAction={async () => {
                    const result = await deleteEmergencyContact(
                      clientId,
                      contact.contactId
                    )
                    if (result.error) return { error: result.error }
                    onOpenChange(false)
                    router.refresh()
                  }}
                />
              </div>
            ) : (
              <span />
            )}
            <ButtonRow
              pending={pending}
              main={
                <Button kind="main" type="submit" pending={pending} pendingWords="Saving…">
                  Save
                </Button>
              }
              secondary={
                <Button kind="secondary" type="button" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
              }
            />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

