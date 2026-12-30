import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { saveProfessionalOrganisationAction } from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewOrganisationPage() {
  const context = await requirePractitionerContext()

  return (
    <AppShell>
      <PageBody page="/contacts/organisations/new">
        <PageHeader
          page="/contacts/organisations/new"
          title="New organisation"
        />
        <OrganisationForm
          action={saveProfessionalOrganisationAction.bind(
            null,
            context.practiceId,
            undefined,
          )}
          cancelHref="/contacts/organisations"
        />
      </PageBody>
    </AppShell>
  )
}
