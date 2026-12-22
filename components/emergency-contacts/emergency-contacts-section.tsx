"use client"

import { useState } from "react"

import { EmergencyContactDialog } from "@/components/emergency-contacts/emergency-contact-dialog"
import { EmptyValue, RecordCard } from "@/components/shared/details"
import { formatAustralianPhone } from "@/lib/format/phone"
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
        <ul className="space-y-3">
          {contacts.map((contact) => (
            <li key={contact.contactId}>
              <RecordCard
                name={contact.name}
                facts={[
                  contact.role,
                  contact.phone?.trim()
                    ? formatAustralianPhone(contact.phone)
                    : null,
                  contact.email,
                ]}
                ariaLabel={`Edit ${contact.name}`}
                onOpen={() => openEdit(contact)}
              />
            </li>
          ))}
        </ul>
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
