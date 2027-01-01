"use client"

import { useState } from "react"
import { createPortal } from "react-dom"

import { usePageMove } from "@/components/shared/leaving"
import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"
import { AddButton } from "@/components/shared/buttons"
import { EmptyLine } from "@/components/shared/messages"
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import { emptyList } from "@/lib/ui/message-words"

/**
 * A client's emergency contacts, to read and change: the same on Background, in the
 * interview and on Edit client (DP-6). Tapping a person opens their own form.
 */
export function EmergencyContactsSection({
  clientId,
  contacts,
}: {
  clientId: string
  contacts: EmergencyContactRow[]
}) {
  const move = usePageMove()
  const [open, setOpen] = useState<{ id: string } | "new" | null>(null)
  const close = () => {
    setOpen(null)
    move.refresh()
  }
  return (
    <div className="space-y-4">
      {contacts.length === 0 ? (
        <EmptyLine>{emptyList("emergency contacts")}</EmptyLine>
      ) : (
        <EmergencyContacts contacts={contacts} onOpenContact={(id) => setOpen({ id })} />
      )}
      <AddButton onClick={() => setOpen("new")}>+ Add emergency contact</AddButton>
      {open
        ? createPortal(
            open === "new" ? (
              <RecordPanel
                mode="add"
                recordType="emergency_contact"
                prefill={{ client_id: clientId }}
                onAdded={close}
                onClose={close}
              />
            ) : (
              <RecordPanel mode="edit" recordType="emergency_contact" id={open.id} onClose={close} />
            ),
            document.body
          )
        : null}
    </div>
  )
}
