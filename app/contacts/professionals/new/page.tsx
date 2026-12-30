import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import {
  getProfessions,
  saveProfessionalAction,
} from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewProfessionalPage() {
  const context = await requirePractitionerContext()
  const professions = await getProfessions(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/contacts/professionals/new">
        <PageHeader
          page="/contacts/professionals/new"
          title="New professional"
        />

        <ProfessionalForm
          action={saveProfessionalAction.bind(
            null,
            context.practiceId,
            undefined,
          )}
          professions={professions}
          cancelHref="/contacts/professionals"
        />
      </PageBody>
    </AppShell>
  )
}
