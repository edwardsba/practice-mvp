"use client"

import { ClientContactDetailsCard } from "@/components/clients/client-contact-details-card"
import { ValueLink } from "@/components/shared/details"
import { LeadsAway } from "@/components/shared/panel-place"
import { SectionCards } from "@/components/shared/section-card"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { IdentityFields } from "@/lib/client-background/types"

export function ClientRecordDetails({
  clientId,
  contact,
  identity,
}: {
  clientId: string
  contact: ContactDetailsClient
  identity: IdentityFields
}) {
  return (
    <SectionCards>
      <ClientContactDetailsCard
        clientId={clientId}
        contact={contact}
        identity={identity}
      />
      <LeadsAway>
        <ValueLink href={`/clients/${clientId}`}>Open client</ValueLink>
      </LeadsAway>
    </SectionCards>
  )
}
