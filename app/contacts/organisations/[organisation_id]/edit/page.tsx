import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import {
  getProfessionalOrganisationById,
  saveProfessionalOrganisationAction,
  deleteOrganisation,
} from "@/lib/actions/contacts"
import { requirePractitionerContext } from "@/lib/auth"
import { EntityDeleteSection } from "@/components/entity-delete-section"

export default async function EditOrganisationPage({
  params,
}: {
  params: Promise<{ organisation_id: string }>
}) {
  const { organisation_id: organisationId } = await params
  const context = await requirePractitionerContext()
  const data = await getProfessionalOrganisationById(organisationId)

  if (!data) {
    notFound()
  }

  const { organisation } = data
  return (
    <AppShell>
      <PageBody page="/contacts/organisations/[organisation_id]/edit">
        <PageHeader
          page="/contacts/organisations/[organisation_id]/edit"
          data={{
            organisationId,
            organisationName: organisation.organisationName,
          }}
          kicker="Edit organisation"
          title={organisation.organisationName}
        />

        <OrganisationForm
          action={saveProfessionalOrganisationAction.bind(
            null,
            context.practiceId,
            organisationId,
            null,
          )}
          initialValues={{
            organisationName: organisation.organisationName,
            organisationType: organisation.organisationType,
            streetAddress: organisation.streetAddress,
            postalAddress: organisation.postalAddress,
            phone: organisation.phone,
            fax: organisation.fax,
            faxEmail: organisation.faxEmail,
            email: organisation.email,
            claimsEmail: organisation.claimsEmail,
            secureMessaging: organisation.secureMessaging,
            website: organisation.website,
          }}
          submitLabel="Save organisation"
          cancelHref={`/contacts/organisations/${organisationId}`}
        />

        <EntityDeleteSection
          kind="organisation"
          id={organisationId}
          deleteAction={deleteOrganisation.bind(
            null,
            organisationId,
            context.practiceId,
          )}
        />
      </PageBody>
    </AppShell>
  )
}
