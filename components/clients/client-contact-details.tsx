"use client"

import { useState } from "react"

import { ContactDetailsForm, type ContactDetailsClient } from "@/components/clients/contact-details-form"
import { CardEditButton } from "@/components/shared/card-corner"
import { DetailLine, DetailList } from "@/components/shared/details"
import { CardGroup } from "@/components/shared/section-card"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatCommunicationSummary } from "@/lib/clients/communication-summary"
import { formatDate } from "@/lib/dates/format"
import { formatAustralianPhone } from "@/lib/format/phone"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"

/** A client's contact details in full, with the one Contact details form behind Edit (FM-12, FM-13). */
export function ClientContactDetails({
  clientId,
  contact: loaded,
  title,
}: {
  clientId: string
  contact: ContactDetailsClient
  title?: string
}) {
  const [saved, setSaved] = useState<{ basis: ContactDetailsClient; value: ContactDetailsClient } | null>(null)
  const [editing, setEditing] = useState(false)
  const { isHighlighted, triggerHighlight } = useSectionHighlight()
  const contact = saved?.basis === loaded ? saved.value : loaded

  return (
    <>
      <CardGroup
        title={title}
        highlighted={isHighlighted("contact")}
        corner={<CardEditButton onClick={() => setEditing(true)} />}
      >
        <DetailList>
          <DetailLine label="Name" value={clientNameOnScreen(contact)} />
          <DetailLine label="Date of birth" value={formatDate(contact.dateOfBirth)} />
          <DetailLine label="Phone" value={formatAustralianPhone(contact.phone)} />
          <DetailLine label="Email" value={contact.email} />
          <DetailLine label="Address" value={contact.address} />
          <DetailLine label="Communication" value={formatCommunicationSummary(contact)} />
        </DetailList>
      </CardGroup>
      {editing ? (
        <ContactDetailsForm
          clientId={clientId}
          client={contact}
          onSaved={(value) => {
            setSaved({ basis: loaded, value })
            triggerHighlight("contact")
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  )
}
