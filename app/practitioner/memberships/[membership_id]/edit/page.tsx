import { notFound } from "next/navigation"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { getMembership } from "@/lib/actions/practitioner-practice"
import { MembershipForm } from "@/components/practitioner/membership-form"
import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function EditMembershipPage({
  params,
}: {
  params: Promise<{ membership_id: string }>
}) {
  await requirePractitionerContext()
  const { membership_id: membershipId } = await params
  const membership = await getMembership(membershipId)
  const profile = await getPractitionerProfile()

  if (!membership) {
    notFound()
  }

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/practitioner/memberships/[membership_id]/edit"
          data={{ membershipId }}
        />
      </div>
      <EntityPageHeader
        kicker="Practice membership edit"
        name={membership.practiceName}
        subheading={membership.role}
      />

      <MembershipForm
        practices={[]}
        timeIntervalMinutes={profile?.calendarIntervalMinutes ?? 30}
        initialValues={{
          membershipId: membership.membershipId,
          practiceId: membership.practiceId,
          practiceName: membership.practiceName,
          role: membership.role,
          medicareProviderNumber: membership.medicareProviderNumber,
          availabilityBlocks: membership.availabilityBlocks.map((block) => ({
            dayOfWeek: block.dayOfWeek,
            startTime: block.startTime,
            endTime: block.endTime,
            mode: block.mode as "face_to_face" | "online" | "both",
          })),
        }}
      />
    </AppShell>
  )
}
