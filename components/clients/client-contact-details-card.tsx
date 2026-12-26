"use client"

import { useState } from "react"

import { PersonalDetailsPanel } from "@/components/client-background/personal-details-panel"
import { CardEditButton } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueButton,
} from "@/components/shared/details"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { IdentityFields } from "@/lib/client-background/types"
import { formatCommunicationSummary } from "@/lib/clients/communication-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"

/**
 * Client page Contact details card (FM-12, FM-13):
 * opens the shared Personal details section form in SidePanel instead of navigating
 * to `/clients/[client_id]/edit`.
 */
export function ClientContactDetailsCard({
  clientId,
  contact: initialContact,
  identity: initialIdentity,
}: {
  clientId: string
  contact: ContactDetailsClient
  identity: IdentityFields
}) {
  const [contactOverride, setContactOverride] = useState<{
    basis: ContactDetailsClient
    value: ContactDetailsClient
  } | null>(null)
  const [identityOverride, setIdentityOverride] = useState<{
    basis: IdentityFields
    value: IdentityFields
  } | null>(null)
  const [open, setOpen] = useState(false)
  const { highlightClass, triggerHighlight } = useSectionHighlight()

  const contact =
    contactOverride?.basis === initialContact
      ? contactOverride.value
      : initialContact
  const identity =
    identityOverride?.basis === initialIdentity
      ? identityOverride.value
      : initialIdentity

  const communicationLine = formatCommunicationSummary({
    commsOptOut: contact.commsOptOut,
    reminderOptOut: contact.reminderOptOut,
    preSessionOptOut: contact.preSessionOptOut,
    postSessionOptOut: contact.postSessionOptOut,
    adminCommsOptOut: contact.adminCommsOptOut,
    onlineBookingPermitted: contact.onlineBookingPermitted,
  })

  return (
    <>
      <SectionCard
        title="Contact details"
        highlighted={Boolean(highlightClass("contact"))}
        corner={<CardEditButton onClick={() => setOpen(true)} />}
      >
        <DetailList>
          <DetailLine
            label="Phone"
            value={
              contact.phone?.trim() ? (
                formatAustralianPhone(contact.phone)
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine
            label="Email"
            value={contact.email?.trim() || <EmptyValue />}
          />
          <DetailLine
            label="Address"
            value={contact.address?.trim() || <EmptyValue />}
          />
          <DetailLine
            label="Communication"
            value={
              <ValueButton onClick={() => setOpen(true)}>
                {communicationLine}
              </ValueButton>
            }
          />
        </DetailList>
      </SectionCard>

      {open ? (
        <PersonalDetailsPanel
          clientId={clientId}
          contact={contact}
          identity={identity}
          initialSection="contact"
          onSaved={(updated) => {
            setContactOverride({
              basis: initialContact,
              value: updated.contact,
            })
            setIdentityOverride({
              basis: initialIdentity,
              value: updated.identity,
            })
            triggerHighlight("contact")
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
