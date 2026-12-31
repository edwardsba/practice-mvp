"use client"

import { CardEditLink } from "@/components/shared/card-corner"
import { useOnItsOwnPage } from "@/components/shared/panel-place"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { professionalName } from "@/lib/client-background/professionals"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { emptyList } from "@/lib/ui/message-words"

export type OrganisationDetailsData = {
  organisation: {
    organisationName: string
    organisationType: string | null
    phone: string | null
    fax: string | null
    faxEmail: string | null
    email: string | null
    secureMessaging: string | null
    website: string | null
    streetAddress: string | null
    postalAddress: string | null
  }
  linkedProfessionals?: Array<{
    professionalId: string
    title: string | null
    firstName: string
    lastName: string
    directPhone: string | null
    directEmail: string | null
  }>
}

/**
 * Shared organisation details body (PN-3). Used on the Contacts page and in panels.
 */
export function OrganisationDetails({
  data,
  page,
  editHref,
}: {
  data: OrganisationDetailsData
  page: PageRegistryKey
  editHref?: string
}) {
  const onItsOwnPage = useOnItsOwnPage()
  const { organisation, linkedProfessionals = [] } = data

  return (
    <SectionCards>
      <SectionCard
        title="Details"
        corner={editHref ? <CardEditLink href={editHref} /> : undefined}
      >
        <DetailList>
          <DetailLine
            label="Organisation name"
            value={organisation.organisationName}
          />
          <DetailLine
            label="Organisation type"
            value={organisation.organisationType ?? null}
          />
          <DetailLine
            label="Phone"
            value={
              organisation.phone?.trim() ? (
                formatAustralianPhone(organisation.phone)
              ) : (
                <EmptyValue />
              )
            }
          />
          <DetailLine label="Fax" value={organisation.fax ?? null} />
          <DetailLine label="Fax email" value={organisation.faxEmail ?? null} />
          <DetailLine label="Email" value={organisation.email ?? null} />
          <DetailLine
            label="Secure messaging"
            value={organisation.secureMessaging ?? null}
          />
          <DetailLine label="Website" value={organisation.website ?? null} />
        </DetailList>
      </SectionCard>

      <SectionCard title="Address">
        <DetailList>
          <DetailLine
            label="Street address"
            value={organisation.streetAddress ?? null}
          />
          <DetailLine
            label="Postal address"
            value={organisation.postalAddress ?? null}
          />
        </DetailList>
      </SectionCard>

      {onItsOwnPage ? (
        <SectionCard title="Linked professionals">
          <RecordList
            page={page}
            empty={emptyList("linked professionals", { yet: false })}
            columns={[
              { id: "name", label: "Name", part: "name" },
              { id: "phone", label: "Phone", part: "fact" },
              { id: "email", label: "Email", part: "fact" },
            ]}
            items={linkedProfessionals.map((professional) => ({
              key: professional.professionalId,
              href: `/contacts/professionals/${professional.professionalId}`,
              cells: {
                name: professionalName(professional),
                phone: professional.directPhone?.trim()
                  ? formatAustralianPhone(professional.directPhone)
                  : "—",
                email: professional.directEmail ?? "—",
              },
            }))}
          />
        </SectionCard>
      ) : null}
    </SectionCards>
  )
}
