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
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { formatProfessionalName } from "@/lib/contacts/format"
import { formatAustralianPhone } from "@/lib/format/phone"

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
  showLinkedProfessionals = true,
  editHref,
}: {
  data: OrganisationDetailsData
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
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linkedProfessionals.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="h-20 text-center text-muted-foreground"
                      >
                        No linked professionals.
                      </TableCell>
                    </TableRow>
                  ) : (
                    linkedProfessionals.map((professional) => (
                      <TableRow key={professional.professionalId}>
                        <TableCell>
                          <Link
                            href={`/contacts/professionals/${professional.professionalId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {formatProfessionalName(
                              professional.title,
                              professional.firstName,
                              professional.lastName
                            )}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {professional.directPhone?.trim()
                            ? formatAustralianPhone(professional.directPhone)
                            : "—"}
                        </TableCell>
                        <TableCell>{professional.directEmail ?? "—"}</TableCell>
                      </TableRow>
                    ))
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
