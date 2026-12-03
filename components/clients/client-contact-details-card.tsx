"use client"

import { useState } from "react"

import { PersonalDetailsPanel } from "@/components/client-background/personal-details-panel"
import {
  ClientPanel,
  ClientPanelField,
  ClientPanelFields,
} from "@/components/clients/client-panel"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { IdentityFields } from "@/lib/client-background/types"
import { formatCommunicationSummary } from "@/lib/clients/communication-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { cn } from "@/lib/utils"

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
    contactOverride?.basis === initialContact ? contactOverride.value : initialContact
  const identity =
    identityOverride?.basis === initialIdentity ? identityOverride.value : initialIdentity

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
      <ClientPanel
        title="Contact details"
        control="edit"
        onEdit={() => setOpen(true)}
        className={cn("transition-colors duration-300", highlightClass("contact"))}
      >
        <ClientPanelFields>
          <ClientPanelField label="Phone">
            {contact.phone?.trim() ? (
              formatAustralianPhone(contact.phone)
            ) : (
              <span className="font-normal text-muted-foreground">
                None recorded
              </span>
            )}
          </ClientPanelField>
          <ClientPanelField label="Email">
            {contact.email?.trim() || (
              <span className="font-normal text-muted-foreground">
                None recorded
              </span>
            )}
          </ClientPanelField>
          <ClientPanelField label="Address">
            {contact.address?.trim() || (
              <span className="font-normal text-muted-foreground">
                None recorded
              </span>
            )}
          </ClientPanelField>
          <ClientPanelField label="Communication">
            <button
              type="button"
              className="text-left font-normal text-primary hover:underline"
              onClick={() => setOpen(true)}
            >
              {communicationLine}
            </button>
          </ClientPanelField>
        </ClientPanelFields>
      </ClientPanel>

      {open ? (
        <PersonalDetailsPanel
          clientId={clientId}
          contact={contact}
          identity={identity}
          initialSection="contact"
          onSaved={(updated) => {
            setContactOverride({ basis: initialContact, value: updated.contact })
            setIdentityOverride({ basis: initialIdentity, value: updated.identity })
            triggerHighlight("contact")
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
