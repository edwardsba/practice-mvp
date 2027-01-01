import { getPractice } from "@/app/practice/actions"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardEditLink } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { DetailLine, DetailList } from "@/components/shared/details"
import { panelHref } from "@/lib/navigation/panel-url"
import { asTyped } from "@/lib/ui/title-words"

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
          title={asTyped(practice.practiceName)}
          summary={
            practice.address?.trim() || practice.abn?.trim() || undefined
          }
        />

        <SectionCard
          title="Practice details"
          corner={<CardEditLink href={panelHref("/practice", "edit-practice")} />}
        >
          <DetailList>
            <DetailLine
              label="Practice name"
              value={practice.practiceName ?? null}
            />
            <DetailLine
              label="Location nickname"
              value={practice.locationNickname ?? null}
            />
            <DetailLine label="Timezone" value={practice.timezone ?? null} />
            <DetailLine label="ABN" value={practice.abn ?? null} />
            <DetailLine label="Phone" value={practice.phone ?? null} />
            <DetailLine label="Fax" value={practice.fax ?? null} />
            <DetailLine label="Email" value={practice.email ?? null} />
            <DetailLine label="Website" value={practice.website ?? null} />
            <DetailLine label="Address" value={practice.address ?? null} />
          </DetailList>
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
