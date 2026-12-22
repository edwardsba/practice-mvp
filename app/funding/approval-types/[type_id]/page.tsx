import Link from "next/link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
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
import { BackButton } from "@/components/ui/back-button"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { getFundingApprovalTypeById } from "@/lib/actions/funding"
import { requirePractitionerContext } from "@/lib/auth"

export default async function FundingApprovalTypeDetailPage({
  params,
}: {
  params: Promise<{ type_id: string }>
}) {
  const { type_id: typeId } = await params
  const context = await requirePractitionerContext()
  const type = await getFundingApprovalTypeById(context.practiceId, typeId)

  if (!type) {
    notFound()
  }

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/funding/approval-types/[type_id]"
          data={{ typeId, typeName: type.name }}
        />
      </div>
      <EntityPageHeader
        kicker="Funding approval type"
        name={type.name}
        subheading={type.claimTypeName ?? "No claim type set"}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href={`/funding/approval-types/${typeId}/edit`}>Edit</Link>
          </Button>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Approval type name" value={type.name} />
            <DetailLine
              label="Claim type"
              value={type.claimTypeName?.trim() ? type.claimTypeName : <EmptyValue />}
            />
            <DetailLine
              label="Duration to expiry"
              value={
                type.durationMonths ? `${type.durationMonths} months` : "No limit"
              }
            />
            <DetailLine
              label="No. of appointments"
              value={
                type.appointmentsApproved != null ? (
                  type.appointmentsApproved
                ) : (
                  <EmptyValue />
                )
              }
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reporting requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Appointment no.</TableHead>
                  <TableHead>Report type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {type.reports.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={2}
                      className="h-16 text-center text-muted-foreground"
                    >
                      No reporting requirements configured.
                    </TableCell>
                  </TableRow>
                ) : (
                  type.reports.map((report) => (
                    <TableRow key={report.reportRequirementId}>
                      <TableCell>{report.appointmentNumber}</TableCell>
                      <TableCell>{report.reportType}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}
