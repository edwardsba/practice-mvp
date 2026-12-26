"use client"

import Link from "next/link"

import { ClientContactDetailsCard } from "@/components/clients/client-contact-details-card"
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
      <Link
        href={`/clients/${clientId}`}
        className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
      >
        Open client
      </Link>
    </SectionCards>
  )
}
