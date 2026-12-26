import { getPractitionerProfile } from "@/app/practitioner/actions"
import { getPracticesForMembershipSelect } from "@/lib/actions/practitioner-practice"
import { MembershipForm } from "@/components/practitioner/membership-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewMembershipPage() {
  await requirePractitionerContext()
  const practices = await getPracticesForMembershipSelect()
  const profile = await getPractitionerProfile()

  return (
    <AppShell>
      <PageBody page="/practitioner/memberships/new">
        <PageHeader
          page="/practitioner/memberships/new"
          title="New practice membership"
        />

        <MembershipForm
          practices={practices}
          timeIntervalMinutes={profile?.calendarIntervalMinutes ?? 30}
        />
      </PageBody>
    </AppShell>
  )
}
