"use client"

import { ClientContactDetails } from "@/components/clients/client-contact-details"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import { ValueLink } from "@/components/shared/details"
import { LeadsAway } from "@/components/shared/panel-place"
import { SectionCard, SectionCards } from "@/components/shared/section-card"

export function ClientRecordDetails({ clientId, contact }: { clientId: string; contact: ContactDetailsClient }) {
  return (
    <SectionCards>
      <SectionCard>
        <ClientContactDetails clientId={clientId} contact={contact} title="Contact details" />
      </SectionCard>
      <LeadsAway>
        <ValueLink href={`/clients/${clientId}`}>Open client</ValueLink>
      </LeadsAway>
    </SectionCards>
  )
}
