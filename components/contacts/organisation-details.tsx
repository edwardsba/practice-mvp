import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { formatProfessionalName } from "@/lib/contacts/format"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : <EmptyValue />
}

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
  showLinkedProfessionals = true,
  editHref,
}: {
  data: OrganisationDetailsData
  page: PageRegistryKey
  showLinkedProfessionals?: boolean
  editHref?: string
}) {
  const { organisation, linkedProfessionals = [] } = data

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          {editHref ? (
            <CardCorner>
              <CardEditLink href={editHref} />
            </CardCorner>
          ) : null}
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Organisation name" value={organisation.organisationName} />
            <DetailLine label="Organisation type" value={shown(organisation.organisationType)} />
            <DetailLine
              label="Phone"
              value={
                organisation.phone?.trim()
                  ? formatAustralianPhone(organisation.phone)
                  : <EmptyValue />
              }
            />
            <DetailLine label="Fax" value={shown(organisation.fax)} />
            <DetailLine label="Fax email" value={shown(organisation.faxEmail)} />
            <DetailLine label="Email" value={shown(organisation.email)} />
            <DetailLine label="Secure messaging" value={shown(organisation.secureMessaging)} />
            <DetailLine label="Website" value={shown(organisation.website)} />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Address</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Street address" value={shown(organisation.streetAddress)} />
            <DetailLine label="Postal address" value={shown(organisation.postalAddress)} />
          </DetailList>
        </CardContent>
      </Card>

      {showLinkedProfessionals ? (
        <Card>
          <CardHeader>
            <CardTitle>Linked professionals</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordList
              page={page}
              empty="No linked professionals."
              columns={[
                { id: "name", label: "Name", part: "name" },
                { id: "phone", label: "Phone", part: "fact" },
                { id: "email", label: "Email", part: "fact" },
              ]}
              items={linkedProfessionals.map((professional) => ({
                key: professional.professionalId,
                href: `/contacts/professionals/${professional.professionalId}`,
                cells: {
                  name: formatProfessionalName(
                    professional.title,
                    professional.firstName,
                    professional.lastName
                  ),
                  phone: professional.directPhone?.trim()
                    ? formatAustralianPhone(professional.directPhone)
                    : "—",
                  email: professional.directEmail ?? "—",
                },
              }))}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
