import Link from "next/link"

import { getPractitionerProfile } from "@/app/practitioner/actions"
import { PractitionerForm } from "@/app/practitioner/practitioner-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { formatPractitionerViewName } from "@/lib/practitioner/format"

export default async function EditPractitionerPage() {
  const profile = await getPractitionerProfile()

  if (!profile) {
    return (
      <AppShell>
        <PageBody page="/practitioner/edit">
          <PageHeader page="/practitioner/edit" title="Edit profile" />
          <p className="text-muted-foreground">
            Practitioner profile not found.
          </p>
        </PageBody>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <PageBody page="/practitioner/edit">
        <PageHeader
          page="/practitioner/edit"
          kicker="Edit practitioner profile"
          title={formatPractitionerViewName(profile)}
        />

        <PractitionerForm profile={profile} />
      </PageBody>
    </AppShell>
  )
}
