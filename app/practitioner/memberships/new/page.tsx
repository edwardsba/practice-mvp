import { getPractitionerProfile } from "@/app/practitioner/actions"
import { getPracticesForMembershipSelect } from "@/lib/actions/practitioner-practice"
import { MembershipForm } from "@/components/practitioner/membership-form"
import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { ListPageHeader } from "@/components/ui/list-page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewMembershipPage() {
  await requirePractitionerContext()
  const practices = await getPracticesForMembershipSelect()
  const profile = await getPractitionerProfile()

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/practitioner/memberships/new"
        />
      </div>
      <ListPageHeader heading="Add practice" />

      <MembershipForm
        practices={practices}
        timeIntervalMinutes={profile?.calendarIntervalMinutes ?? 30}
      />
    </AppShell>
  )
}
