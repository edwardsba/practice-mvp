import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionsManager } from "@/components/contacts/professions-manager"
import { getProfessions } from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"

export default async function ProfessionsSettingsPage() {
  const context = await requirePractitionerContext()
  const professions = await getProfessions(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/settings/professions">
        <PageHeader page="/settings/professions" title="Professions" />

        <ProfessionsManager
          practiceId={context.practiceId}
          professions={professions}
        />
      </PageBody>
    </AppShell>
  )
}
