import { RecordCard, RecordCardList } from "@/components/shared/details"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"

export type EmergencyContactCard = Pick<
  EmergencyContactRow,
  "contactId" | "role" | "name" | "phone" | "email"
>

function phoneFact(phone: string | null | undefined): string | null {
  const formatted = formatAustralianPhone(phone)
  return formatted || null
}

/**
 * Emergency contacts, one card each (DP-6).
 * The role sits above the name. Phone and email sit on the grey line.
 * Tapping is decided by the place that shows the cards.
 */
export function EmergencyContacts({
  contacts,
  onOpenContact,
  onOpenSection,
}: {
  contacts: readonly EmergencyContactCard[]
  /** Opens that contact's own form. */
  onOpenContact?: (contactId: string) => void
  /** Opens the section form. */
  onOpenSection?: () => void
}) {
  if (contacts.length === 0) return null

  return (
    <RecordCardList>
      {contacts.map((contact) => {
        const open = onOpenContact
          ? () => onOpenContact(contact.contactId)
          : onOpenSection
        return (
          <RecordCard
            key={contact.contactId}
            role={contact.role?.trim() || undefined}
            name={contact.name.trim() || "Unnamed"}
            facts={[phoneFact(contact.phone), contact.email]}
            onOpen={open}
          />
        )
      })}
    </RecordCardList>
  )
}
