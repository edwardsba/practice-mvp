import Link from "next/link"
import { RecordPageVisit } from "@/components/ui/back-button"

import { getPractitionerProfile } from "@/app/practitioner/actions"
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
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import {
  formatAvailabilityMode,
  formatDayOfWeek,
  formatPractitionerRegistration,
  formatPractitionerViewName,
  formatTimeForDisplay,
} from "@/lib/practitioner/format"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : <EmptyValue />
}

export default async function PractitionerPage() {
  const profile = await getPractitionerProfile()

  if (!profile) {
    return (
      <AppShell>
      <RecordPageVisit page="/practitioner" />
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-muted-foreground">Practitioner profile not found.</p>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <EntityPageHeader
        kicker="Profile"
        name={formatPractitionerViewName(profile)}
        subheading={formatPractitionerRegistration(
          profile.registrationBody,
          profile.registrationNumber
        )}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href="/practitioner/edit">Edit</Link>
          </Button>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Practitioner details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Name" value={shown(formatPractitionerViewName(profile))} />
            <DetailLine
              label="Registration"
              value={shown(
                formatPractitionerRegistration(
                  profile.registrationBody,
                  profile.registrationNumber
                )
              )}
            />
            <DetailLine label="Phone" value={shown(profile.phone)} />
            <DetailLine label="Email" value={shown(profile.email)} />
            <LongTextValue label="Report signature">{profile.reportSignature}</LongTextValue>
            <LongTextValue label="Report introduction">{profile.reportIntroduction}</LongTextValue>
          </DetailList>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Calendar Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine
              label="Calendar hours"
              value={`${formatTimeForDisplay(profile.calendarStartTime)} – ${formatTimeForDisplay(profile.calendarEndTime)}`}
            />
            <DetailLine
              label="Desktop interval"
              value={`${profile.calendarIntervalMinutes} minutes`}
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Practice memberships</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {profile.memberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No practice memberships yet.
            </p>
          ) : (
            profile.memberships.map((membership) => (
              <div
                key={membership.membershipId}
                className="rounded-lg border p-4"
              >
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <DetailList>
                      <DetailLine
                        label="Practice"
                        value={<ValueLink href="/practice">{membership.practiceName}</ValueLink>}
                      />
                      <DetailLine label="Role" value={shown(membership.role)} />
                      <DetailLine
                        label="Medicare provider number"
                        value={shown(membership.medicareProviderNumber)}
                      />
                    </DetailList>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      href={`/practitioner/memberships/${membership.membershipId}/edit`}
                    >
                      Edit
                    </Link>
                  </Button>
                </div>

                {membership.availabilityBlocks.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Day</TableHead>
                        <TableHead>Start time</TableHead>
                        <TableHead>End time</TableHead>
                        <TableHead>Mode</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {membership.availabilityBlocks.map((block) => (
                        <TableRow key={block.blockId}>
                          <TableCell>
                            {formatDayOfWeek(block.dayOfWeek)}
                          </TableCell>
                          <TableCell>
                            {formatTimeForDisplay(block.startTime)}
                          </TableCell>
                          <TableCell>
                            {formatTimeForDisplay(block.endTime)}
                          </TableCell>
                          <TableCell>
                            {formatAvailabilityMode(block.mode)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No availability blocks configured.
                  </p>
                )}
              </div>
            ))
          )}

          <Button variant="outline" asChild>
            <Link href="/practitioner/memberships/new">Add Practice</Link>
          </Button>
        </CardContent>
      </Card>
    </AppShell>
  )
}
