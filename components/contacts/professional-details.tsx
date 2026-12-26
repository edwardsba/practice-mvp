import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"
import {
  formatOrganisationAddress,
  formatProfessionalName,
} from "@/lib/contacts/format"
import { formatDisplayDate } from "@/lib/funding/format"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { clientNameOnScreen } from "@/lib/clients/client-name"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : <EmptyValue />
}

function shownAddress(street: string | null, postal: string | null) {
  const text = formatOrganisationAddress(street, postal)
  return text === "—" ? <EmptyValue /> : text
}

export type ProfessionalDetailsData = {
  professional: {
    title: string | null
    firstName: string
    lastName: string
    professionName: string | null
  }
  organisationLinks: Array<{
    linkId: string
    organisationId: string
    organisationName: string
    streetAddress: string | null
    postalAddress: string | null
    medicareProviderNumber: string | null
    directSecureMessaging: string | null
    directPhone: string | null
    directEmail: string | null
  }>
  referrals?: Array<{
    fundingApprovalId: string
    clientId: string
    clientFirstName: string
    clientPreferredName: string | null
    clientLastName: string
    dateStart: string | null
    approvalTypeName: string | null
    claimType: string | null
  }>
}

/**
 * Shared professional details body (PN-3). Used on the Contacts page and in panels.
 */
export function ProfessionalDetails({
  data,
  page,
  showReferrals = true,
  editHref,
}: {
  data: ProfessionalDetailsData
  page: PageRegistryKey
  showReferrals?: boolean
  editHref?: string
}) {
  const { professional, organisationLinks, referrals = [] } = data
  const displayName = formatProfessionalName(
    professional.title,
    professional.firstName,
    professional.lastName
  )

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
            <DetailLine label="Name" value={displayName} />
            <DetailLine label="Profession" value={shown(professional.professionName)} />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organisations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {organisationLinks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No linked organisations.
            </p>
          ) : (
            organisationLinks.map((link) => (
              <div key={link.linkId} className="rounded-lg border p-4">
                <DetailList>
                  <DetailLine
                    label="Organisation"
                    value={
                      <ValueLink href={`/contacts/organisations/${link.organisationId}`}>
                        {link.organisationName}
                      </ValueLink>
                    }
                  />
                  <DetailLine
                    label="Address"
                    value={shownAddress(link.streetAddress, link.postalAddress)}
                  />
                  <DetailLine
                    label="Medicare provider no."
                    value={shown(link.medicareProviderNumber)}
                  />
                  <DetailLine
                    label="Secure messaging"
                    value={shown(link.directSecureMessaging)}
                  />
                  <DetailLine
                    label="Direct phone"
                    value={
                      link.directPhone?.trim()
                        ? formatAustralianPhone(link.directPhone)
                        : <EmptyValue />
                    }
                  />
                  <DetailLine label="Direct email" value={shown(link.directEmail)} />
                </DetailList>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {showReferrals ? (
        <Card>
          <CardHeader>
            <CardTitle>Referrals</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordList
              page={page}
              empty="No linked referrals yet."
              columns={[
                { id: "date", label: "Date", part: "name" },
                { id: "client", label: "Client", part: "fact" },
                { id: "approval", label: "Approval type", part: "fact" },
                { id: "claim", label: "Claim type", part: "fact" },
              ]}
              items={referrals.map((referral) => ({
                key: referral.fundingApprovalId,
                href: `/clients/${referral.clientId}`,
                cells: {
                  date: referral.dateStart
                    ? formatDisplayDate(referral.dateStart)
                    : "—",
                  client: `${clientNameOnScreen({ firstName: referral.clientFirstName, preferredName: referral.clientPreferredName, lastName: referral.clientLastName })}`,
                  approval: referral.approvalTypeName ?? "—",
                  claim: referral.claimType ?? "—",
                },
              }))}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
