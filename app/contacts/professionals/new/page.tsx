import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import {
  getProfessionalOrganisations,
  getProfessions,
  saveProfessionalAction,
} from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewProfessionalPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>
}) {
  const { returnTo } = await searchParams
  const context = await requirePractitionerContext()
  const [professions, organisations] = await Promise.all([
    getProfessions(context.practiceId),
    getProfessionalOrganisations(context.practiceId),
  ])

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
            returnTo ?? null,
          )}
          professions={professions}
          organisations={organisations}
          submitLabel="Save professional"
          cancelHref={returnTo ?? "/contacts/professionals"}
        />
      </PageBody>
    </AppShell>
  )
}
