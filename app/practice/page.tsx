import { getPractice } from "@/app/practice/actions"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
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
        <PageBody page="/practice">
          <PageHeader page="/practice" title="Practice" />
          <p className="text-muted-foreground">Practice record not found.</p>
        </PageBody>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <PageBody page="/practice">
        <PageHeader
          page="/practice"
          kicker="Practice"
          title={practice.practiceName}
          summary={
            practice.address?.trim() || practice.abn?.trim() || undefined
          }
        />

        <SectionCard
          title="Practice details"
          corner={
            <CardCorner>
              <CardEditLink href="/practice/edit" />
            </CardCorner>
          }
        >
          <DetailList>
            <DetailLine
              label="Practice name"
              value={shown(practice.practiceName)}
            />
            <DetailLine
              label="Location nickname"
              value={shown(practice.locationNickname)}
            />
            <DetailLine label="Timezone" value={shown(practice.timezone)} />
            <DetailLine label="ABN" value={shown(practice.abn)} />
            <DetailLine label="Phone" value={shown(practice.phone)} />
            <DetailLine label="Fax" value={shown(practice.fax)} />
            <DetailLine label="Email" value={shown(practice.email)} />
            <DetailLine label="Website" value={shown(practice.website)} />
            <DetailLine label="Address" value={shown(practice.address)} />
          </DetailList>
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
