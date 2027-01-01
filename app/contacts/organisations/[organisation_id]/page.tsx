import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { getProfessionalOrganisationById } from "@/lib/actions/contacts"
import { panelHref } from "@/lib/navigation/panel-url"
import { asTyped } from "@/lib/ui/title-words"

export default async function OrganisationDetailPage({
  params,
}: {
  params: Promise<{ organisation_id: string }>
}) {
  const { organisation_id: organisationId } = await params
  const data = await getProfessionalOrganisationById(organisationId)

  if (!data) {
    notFound()
  }

  const { organisation } = data

  return (
    <AppShell>
      <PageBody page="/contacts/organisations/[organisation_id]">
        <PageHeader
          page="/contacts/organisations/[organisation_id]"
          data={{
            organisationId,
            organisationName: organisation.organisationName,
          }}
          kicker="Professional organisation"
          title={asTyped(organisation.organisationName)}
          summary={organisation.organisationType ?? "No organisation type set"}
        />

        <OrganisationDetails
          data={data}
          page="/contacts/organisations/[organisation_id]"
          editHref={panelHref(`/contacts/organisations/${organisationId}`, "edit-organisation", { id: organisationId })}
        />
      </PageBody>
    </AppShell>
  )
}
