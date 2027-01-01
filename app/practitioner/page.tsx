import { EmptyLine } from "@/components/shared/messages"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardEditLink } from "@/components/shared/card-corner"
import { MembershipDetails } from "@/components/practitioner/membership-details"
import { panelHref } from "@/lib/navigation/panel-url"
import { AddButton } from "@/components/shared/buttons"
import { CardGroup, SectionCard } from "@/components/shared/section-card"
import { emptyList } from "@/lib/ui/message-words"
import {
  DetailLine,
  DetailList,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import {
  formatPractitionerRegistration,
  formatPractitionerViewName,
} from "@/lib/practitioner/format"
import { formatTime } from "@/lib/dates/format"
import { asTyped } from "@/lib/ui/title-words"

export default async function PractitionerPage() {
  const profile = await getPractitionerProfile()

  if (!profile) {
    return (
      <AppShell>
        <PageBody page="/practitioner">
          <PageHeader page="/practitioner" title="Profile" />
          <p className="text-muted-foreground">
            Practitioner profile not found.
          </p>
        </PageBody>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <PageBody page="/practitioner">
        <PageHeader
          page="/practitioner"
          kicker="Profile"
          title={asTyped(formatPractitionerViewName(profile))}
          summary={formatPractitionerRegistration(
            profile.registrationBody,
            profile.registrationNumber,
          )}
        />

        <SectionCard
          title="Practitioner details"
          corner={<CardEditLink href={panelHref("/practitioner", "edit-practitioner")} />}
        >
          <DetailList>
            <DetailLine
              label="Name"
              value={formatPractitionerViewName(profile)}
            />
            <DetailLine
              label="Registration"
              value={formatPractitionerRegistration(
                  profile.registrationBody,
                  profile.registrationNumber,
                )}
            />
            <DetailLine label="Phone" value={profile.phone ?? null} />
            <DetailLine label="Email" value={profile.email ?? null} />
            <LongTextValue label="Report signature">
              {profile.reportSignature}
            </LongTextValue>
            <LongTextValue label="Report introduction">
              {profile.reportIntroduction}
            </LongTextValue>
          </DetailList>
        </SectionCard>

        <SectionCard title="Calendar settings">
          <DetailList>
            <DetailLine
              label="Calendar hours"
              value={`${formatTime(profile.calendarStartTime)} – ${formatTime(profile.calendarEndTime)}`}
            />
            <DetailLine
              label="Desktop interval"
              value={`${profile.calendarIntervalMinutes} minutes`}
            />
          </DetailList>
        </SectionCard>

        <SectionCard title="Practice memberships">
          {profile.memberships.length === 0 ? (
            <EmptyLine>{emptyList("practice memberships")}</EmptyLine>
          ) : (
            profile.memberships.map((membership) => (
              <CardGroup
                key={membership.membershipId}
                title={
                  <ValueLink href="/practice">
                    {membership.practiceName}
                  </ValueLink>
                }
                corner={
                  <CardEditLink href={panelHref("/practitioner", "edit-membership", { id: membership.membershipId })} />
                }
              >
                <MembershipDetails page="/practitioner" membership={membership} />
              </CardGroup>
            ))
          )}
          <AddButton href={panelHref("/practitioner", "new-membership")}>+ Add practice</AddButton>
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
