import Link from "next/link"

import { getPractice } from "@/app/practice/actions"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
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
        <PageHeader page="/practice" title="Practice" />
        <p className="text-muted-foreground">Practice record not found.</p>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <PageHeader
              page="/practice"
              kicker="Practice"
              title={practice.practiceName}
              summary={practice.address?.trim() || practice.abn?.trim() || undefined}
              action={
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
