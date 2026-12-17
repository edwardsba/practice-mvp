import Link from "next/link"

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
import { formatProfessionalName } from "@/lib/contacts/format"
import { formatAustralianPhone } from "@/lib/format/phone"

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
}: {
  data: OrganisationDetailsData
  showLinkedProfessionals?: boolean
}) {
  const { organisation, linkedProfessionals = [] } = data

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Organisation name</dt>
              <dd className="font-medium">{organisation.organisationName}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Organisation type</dt>
              <dd className="font-medium">
                {organisation.organisationType ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Phone</dt>
              <dd className="font-medium">
                {organisation.phone?.trim()
                  ? formatAustralianPhone(organisation.phone)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Fax</dt>
              <dd className="font-medium">{organisation.fax ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Fax email</dt>
              <dd className="font-medium">{organisation.faxEmail ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Email</dt>
              <dd className="font-medium">{organisation.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Secure messaging</dt>
              <dd className="font-medium">
                {organisation.secureMessaging ?? "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Website</dt>
              <dd className="font-medium">{organisation.website ?? "—"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Address</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Street address</dt>
              <dd className="font-medium">
                {organisation.streetAddress ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Postal address</dt>
              <dd className="font-medium">
                {organisation.postalAddress ?? "—"}
              </dd>
            </div>
          </dl>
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
