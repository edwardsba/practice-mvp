"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState } from "react"
import { createPortal } from "react-dom"

import {
  createEmergencyContact,
  deleteEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { TextField } from "@/components/shared/fields"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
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
  const [role, setRole] = useState(contact?.role ?? "")
  const [name, setName] = useState(contact?.name ?? "")
  const [phone, setPhone] = useState(contact?.phone ?? "")
  const [email, setEmail] = useState(contact?.email ?? "")

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
    }
  }, [state.success, onOpenChange])

  const dirty =
    role !== (contact?.role ?? "") ||
    name !== (contact?.name ?? "") ||
    phone !== (contact?.phone ?? "") ||
    email !== (contact?.email ?? "")

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      title={contact ? "Edit emergency contact" : "Add emergency contact"}
      dirty={dirty}
      saving={pending}
      error={state.error}
      onDismiss={() => onOpenChange(false)}
      footer={
        <SidePanelFooter
          saving={pending}
          error={state.error}
          onSave={() => {
            const form = document.getElementById("emergency-contact-form")
            if (form instanceof HTMLFormElement) form.requestSubmit()
          }}
        />
      }
    >
      <form id="emergency-contact-form" action={formAction} className="space-y-4">
        <TextField
          id="role"
          name="role"
          label="Role"
          value={role}
          onChange={setRole}
          placeholder="e.g. Partner"
        />
        <TextField
          id="name"
          name="name"
          label="Name"
          required
          value={name}
          onChange={setName}
        />
        <TextField
          id="phone"
          name="phone"
          label="Phone"
          value={phone}
          onChange={setPhone}
        />
        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
        />
        {contact ? (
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
        ) : null}
      </form>
    </SidePanel>,
    document.body
  )
}
