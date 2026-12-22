"use client"

import { useState } from "react"

import { EmergencyContactDialog } from "@/components/emergency-contacts/emergency-contact-dialog"
import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"
import { EmptyValue } from "@/components/shared/details"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"

export function EmergencyContactsSection({
  clientId,
  contacts,
}: {
  clientId: string
  contacts: EmergencyContactRow[]
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingContact, setEditingContact] =
    useState<EmergencyContactRow | null>(null)

  function openAdd() {
    setEditingContact(null)
    setDialogOpen(true)
  }

  function openEdit(contact: EmergencyContactRow) {
    setEditingContact(contact)
    setDialogOpen(true)
  }

  return (
    <div className="mx-4 space-y-3">
      {contacts.length === 0 ? (
        <EmptyValue list />
      ) : (
        <EmergencyContacts
          contacts={contacts}
          onOpenContact={(contactId) => {
            const contact = contacts.find((row) => row.contactId === contactId)
            if (contact) openEdit(contact)
          }}
        />
      )}

      <button
        type="button"
        className="px-1 text-sm text-primary underline-offset-2 hover:underline"
        onClick={openAdd}
      >
        + Add emergency contact
      </button>

      <EmergencyContactDialog
        key={editingContact?.contactId ?? "new"}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingContact(null)
        }}
        clientId={clientId}
        contact={editingContact}
      />
    </div>
  )
}
