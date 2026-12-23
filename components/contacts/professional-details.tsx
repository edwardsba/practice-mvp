import Link from "next/link"

import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
  showReferrals = true,
  editHref,
}: {
  data: ProfessionalDetailsData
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
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Approval type</TableHead>
                    <TableHead>Claim type</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {referrals.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-20 text-center text-muted-foreground"
                      >
                        No linked referrals yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    referrals.map((referral) => {
                      const clientHref = `/clients/${referral.clientId}`
                      return (
                        <TableRow
                          key={referral.fundingApprovalId}
                          className="cursor-pointer hover:bg-muted/50"
                        >
                          <TableCell>
                            <Link href={clientHref} className="block">
                              {referral.dateStart
                                ? formatDisplayDate(referral.dateStart)
                                : "—"}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={clientHref}
                              className="block font-medium text-primary hover:underline"
                            >
                              {referral.clientLastName}, {referral.clientFirstName}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link href={clientHref} className="block">
                              {referral.approvalTypeName ?? "—"}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link href={clientHref} className="block">
                              {referral.claimType ?? "—"}
                            </Link>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
