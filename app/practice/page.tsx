import Link from "next/link"
import { RecordPageVisit } from "@/components/ui/back-button"

import { getPractice } from "@/app/practice/actions"
import { AppShell } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"

function shown(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : <EmptyValue />
}

export default async function PracticePage() {
  const practice = await getPractice()

  if (!practice) {
    return (
      <AppShell>
      <RecordPageVisit page="/practice" />
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Practice</h1>
        <p className="text-muted-foreground">Practice record not found.</p>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <EntityPageHeader
        kicker="Practice"
        name={practice.practiceName}
        subheading={practice.address?.trim() || practice.abn?.trim() || undefined}
        subheadingAction={
          <Button variant="outline" size="sm" asChild>
            <Link href="/practice/edit">Edit</Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Practice details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Practice name" value={shown(practice.practiceName)} />
            <DetailLine label="Location nickname" value={shown(practice.locationNickname)} />
            <DetailLine label="Timezone" value={shown(practice.timezone)} />
            <DetailLine label="ABN" value={shown(practice.abn)} />
            <DetailLine label="Phone" value={shown(practice.phone)} />
            <DetailLine label="Fax" value={shown(practice.fax)} />
            <DetailLine label="Email" value={shown(practice.email)} />
            <DetailLine label="Website" value={shown(practice.website)} />
            <DetailLine label="Address" value={shown(practice.address)} />
          </DetailList>
        </CardContent>
      </Card>
    </AppShell>
  )
}
